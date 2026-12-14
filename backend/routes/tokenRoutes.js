const express = require("express");
const router = express.Router();
const Token = require("../models/Token");
const Queue = require("../models/Queue");
const sendEmail = require("../utils/email");
const { requireAuth, requireRole } = require("../middleware/auth");
const DAILY_TOKEN_LIMIT = 100;

// Get today's date range in Indian Standard Time (IST)
const getIndiaDayRange = () => {
  const now = new Date();

  // IST is UTC + 5 hours 30 minutes
  const indiaTime = new Date(now.getTime() + 330 * 60 * 1000);

  const year = indiaTime.getUTCFullYear();
  const month = indiaTime.getUTCMonth();
  const day = indiaTime.getUTCDate();

  const startOfDay = new Date(Date.UTC(year, month, day) - 330 * 60 * 1000);

  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

  return { startOfDay, endOfDay };
};

// Get or create queue state
const getQueueState = async () => {
  let queue = await Queue.findById("main");

  if (!queue) {
    queue = await Queue.create({ _id: "main" });
  }

  return queue;
};

// Recalculate queue positions for one department
const updateQueuePositions = async (department) => {
  const waitingTokens = await Token.find({
    department,
    status: "Waiting",
  }).sort({ createdAt: 1 });

  for (let i = 0; i < waitingTokens.length; i++) {
    waitingTokens[i].queuePosition = i + 1;
    waitingTokens[i].estimatedWaitTime = i * 10;
    await waitingTokens[i].save();
  }
};

// Generate a new token
router.post("/generate", async (req, res) => {
  try {
    const { citizenName, mobileNumber, email, department, serviceType } =
      req.body;

    // Validate required fields
    if (
      !citizenName ||
      !mobileNumber ||
      !email ||
      !department ||
      !serviceType
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // Validate mobile number
    if (!/^[0-9]{10}$/.test(mobileNumber.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number",
      });
    }

    // Get today's IST date range
    const { startOfDay, endOfDay } = getIndiaDayRange();

    // Count tokens generated today for this department
    const tokensGeneratedToday = await Token.countDocuments({
      department: department.trim(),
      createdAt: {
        $gte: startOfDay,
        $lt: endOfDay,
      },
    });

    // Enforce daily token limit
    if (tokensGeneratedToday >= DAILY_TOKEN_LIMIT) {
      return res.status(429).json({
        success: false,
        message: `Daily token limit reached for ${department}. Only 100 tokens are allowed per department per day. Please try again tomorrow.`,
        dailyLimit: DAILY_TOKEN_LIMIT,
        tokensGeneratedToday,
        remainingTokens: 0,
      });
    }

    // Calculate queue position
    const queuePosition =
      (await Token.countDocuments({
        department: department.trim(),
        status: "Waiting",
      })) + 1;

    const estimatedWaitTime = (queuePosition - 1) * 10;

    const tokenNumber = `QF-${Date.now()}`;

    // Create token
    const newToken = await Token.create({
      tokenNumber,
      citizenName: citizenName.trim(),
      mobileNumber: mobileNumber.trim(),
      email: email.trim().toLowerCase(),
      department: department.trim(),
      serviceType: serviceType.trim(),
      queuePosition,
      estimatedWaitTime,
      counterNumber: null,
    });

    // Send confirmation email
    const emailMessage = `
      <h2>Welcome to QFLOW!</h2>
      <p>Hello ${citizenName},</p>
      <p>Your token has been generated successfully.</p>
      <h3>Token Number: ${tokenNumber}</h3>
      <p><b>Department:</b> ${department}</p>
      <p><b>Service:</b> ${serviceType}</p>
      <p><b>Queue Position:</b> ${queuePosition}</p>
      <p><b>Estimated Waiting Time:</b> ${estimatedWaitTime} minutes</p>
      <p><b>Daily Department Limit:</b> ${DAILY_TOKEN_LIMIT}</p>
      <p>Thank you for using QFLOW.</p>
    `;

    const emailSent = await sendEmail(
      newToken.email,
      "QFLOW - Token Confirmation",
      emailMessage,
    );

    res.status(201).json({
      success: true,
      message: "Token generated successfully!",
      emailSent,
      dailyLimit: DAILY_TOKEN_LIMIT,
      tokensGeneratedToday: tokensGeneratedToday + 1,
      remainingTokens: DAILY_TOKEN_LIMIT - tokensGeneratedToday - 1,
      token: newToken,
    });
  } catch (error) {
    console.error("Token generation error:", error);

    res.status(500).json({
      success: false,
      message: "Token generation failed",
      error: error.message,
    });
  }
});

// Cancel an existing token
router.patch("/cancel/:tokenNumber", async (req, res) => {
  try {
    const { tokenNumber } = req.params;

    const token = await Token.findOne({ tokenNumber });

    if (!token) {
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    if (token.status !== "Waiting") {
      return res.status(400).json({
        success: false,
        message: "Only waiting tokens can be cancelled",
      });
    }

    token.status = "Cancelled";
    token.queuePosition = 0;
    token.estimatedWaitTime = 0;
    token.counterNumber = null;

    await token.save();

    await updateQueuePositions(token.department);

    res.status(200).json({
      success: true,
      message: "Token cancelled successfully!",
      token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to cancel token",
      error: error.message,
    });
  }
});

// Track an existing token
router.get("/track/:tokenNumber", async (req, res) => {
  try {
    const { tokenNumber } = req.params;

    const token = await Token.findOne({ tokenNumber });

    if (!token) {
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Token details fetched successfully!",
      token: {
        tokenNumber: token.tokenNumber,
        citizenName: token.citizenName,
        department: token.department,
        serviceType: token.serviceType,
        status: token.status,
        queuePosition: token.queuePosition,
        estimatedWaitTime: token.estimatedWaitTime,
        counterNumber: token.counterNumber,
        createdAt: token.createdAt,
        calledAt: token.calledAt,
        completedAt: token.completedAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to track token",
      error: error.message,
    });
  }
});
// Protect all staff routes
router.use("/staff", requireAuth, requireRole("staff"));
// Get all tokens and queue status for Staff Dashboard
router.get("/staff/queue", async (req, res) => {
  try {
    const tokens = await Token.find().sort({ createdAt: -1 });
    const queueStatus = await getQueueState();

    res.status(200).json({
      success: true,
      count: tokens.length,
      tokens,
      queueStatus,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch queue",
      error: error.message,
    });
  }
});

// Get queue pause/resume status
router.get("/staff/queue-status", async (req, res) => {
  try {
    const queue = await getQueueState();

    res.status(200).json({
      success: true,
      queue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch queue status",
      error: error.message,
    });
  }
});

// Pause queue
router.patch("/staff/queue/pause", async (req, res) => {
  try {
    const queue = await getQueueState();

    if (queue.isPaused) {
      return res.status(200).json({
        success: true,
        message: "Queue is already paused",
        queue,
      });
    }

    queue.isPaused = true;
    queue.pausedAt = new Date();

    await queue.save();

    res.status(200).json({
      success: true,
      message: "Queue paused successfully!",
      queue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to pause queue",
      error: error.message,
    });
  }
});

// Resume queue
router.patch("/staff/queue/resume", async (req, res) => {
  try {
    const queue = await getQueueState();

    if (!queue.isPaused) {
      return res.status(200).json({
        success: true,
        message: "Queue is already active",
        queue,
      });
    }

    queue.isPaused = false;
    queue.resumedAt = new Date();

    await queue.save();

    res.status(200).json({
      success: true,
      message: "Queue resumed successfully!",
      queue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to resume queue",
      error: error.message,
    });
  }
});

// Update token status from Staff Dashboard
router.patch("/staff/:id/status", async (req, res) => {
  try {
    const { status, counterNumber } = req.body;

    const allowedStatuses = [
      "Waiting",
      "In Progress",
      "Completed",
      "Skipped",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid token status",
      });
    }

    // Prevent calling new tokens while queue is paused
    if (status === "In Progress") {
      const queue = await getQueueState();

      if (queue.isPaused) {
        return res.status(403).json({
          success: false,
          message:
            "Queue is paused. Resume the queue before calling the next token.",
          queuePaused: true,
        });
      }
    }

    const updatedToken = await Token.findById(req.params.id);

    if (!updatedToken) {
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    const updateData = { status };

    if (status !== "Waiting") {
      updateData.queuePosition = 0;
      updateData.estimatedWaitTime = 0;
    }

    if (status === "In Progress") {
      updateData.calledAt = new Date();
      updateData.counterNumber = counterNumber || "Counter 1";
    }

    if (status === "Completed") {
      updateData.completedAt = new Date();
      updateData.counterNumber = null;
    }

    if (status === "Waiting") {
      updateData.calledAt = null;
      updateData.completedAt = null;
      updateData.counterNumber = null;
    }

    if (status === "Skipped" || status === "Cancelled") {
      updateData.counterNumber = null;
    }

    Object.assign(updatedToken, updateData);

    await updatedToken.save();

    await updateQueuePositions(updatedToken.department);

    let emailSent = false;

    // Token Called Email
    if (status === "In Progress" && updatedToken.email) {
      const emailMessage = `
        <h2>Your Token Has Been Called!</h2>
        <p>Hello ${updatedToken.citizenName},</p>
        <p>Your token is now being called by the staff.</p>
        <h3>Token Number: ${updatedToken.tokenNumber}</h3>
        <p><b>Department:</b> ${updatedToken.department}</p>
        <p><b>Service:</b> ${updatedToken.serviceType}</p>
        <p><b>Counter Number:</b> ${updatedToken.counterNumber}</p>
        <p>Please proceed to your assigned service counter.</p>
        <p>Thank you for using QFLOW!</p>
      `;

      emailSent = await sendEmail(
        updatedToken.email,
        "QFLOW - Your Token Has Been Called",
        emailMessage,
      );
    }

    // Service Completed Email
    if (status === "Completed" && updatedToken.email) {
      const emailMessage = `
        <h2>Your Service Has Been Completed!</h2>
        <p>Hello ${updatedToken.citizenName},</p>
        <p>Your service has been completed successfully.</p>
        <h3>Token Number: ${updatedToken.tokenNumber}</h3>
        <p><b>Department:</b> ${updatedToken.department}</p>
        <p><b>Service:</b> ${updatedToken.serviceType}</p>
        <p>Thank you for using QFLOW!</p>
      `;

      emailSent = await sendEmail(
        updatedToken.email,
        "QFLOW - Service Completed",
        emailMessage,
      );
    }

    res.status(200).json({
      success: true,
      message: "Token status and queue updated successfully!",
      emailSent,
      token: updatedToken,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to update token status",
      error: error.message,
    });
  }
});

module.exports = router;
