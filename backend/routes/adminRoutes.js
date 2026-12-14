const express = require("express");
const router = express.Router();
// Protect admin APIs while keeping public department/service reads
router.use((req, res, next) => {
  const isPublicRead =
    req.method === "GET" && ["/departments", "/services"].includes(req.path);

  if (isPublicRead) {
    return next();
  }

  requireAuth(req, res, () => {
    requireRole("admin")(req, res, next);
  });
});
const { requireAuth, requireRole } = require("../middleware/auth");
const Token = require("../models/Token");
const Queue = require("../models/Queue");
const Department = require("../models/Department");
const Service = require("../models/Service");
const Counter = require("../models/Counter");

const DAILY_TOKEN_LIMIT = 100;

// Get today's date range in Indian Standard Time
const getIndiaDayRange = () => {
  const now = new Date();

  const indiaTime = new Date(now.getTime() + 330 * 60 * 1000);

  const year = indiaTime.getUTCFullYear();
  const month = indiaTime.getUTCMonth();
  const day = indiaTime.getUTCDate();

  const startOfDay = new Date(Date.UTC(year, month, day) - 330 * 60 * 1000);

  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

  return { startOfDay, endOfDay };
};

// ADMIN OVERVIEW
router.get("/overview", async (req, res) => {
  try {
    const [
      totalTokens,
      waitingTokens,
      inProgressTokens,
      completedTokens,
      cancelledTokens,
      departments,
      services,
      counters,
      queue,
    ] = await Promise.all([
      Token.countDocuments(),
      Token.countDocuments({ status: "Waiting" }),
      Token.countDocuments({ status: "In Progress" }),
      Token.countDocuments({ status: "Completed" }),
      Token.countDocuments({ status: "Cancelled" }),
      Department.countDocuments(),
      Service.countDocuments(),
      Counter.countDocuments(),
      Queue.findById("main"),
    ]);

    res.json({
      totalTokens,
      waitingTokens,
      inProgressTokens,
      completedTokens,
      cancelledTokens,
      departments,
      services,
      counters,
      isQueuePaused: queue?.isPaused || false,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DAILY TOKEN USAGE REPORT
router.get("/daily-report", async (req, res) => {
  try {
    const { startOfDay, endOfDay } = getIndiaDayRange();

    const dateFilter = {
      createdAt: {
        $gte: startOfDay,
        $lt: endOfDay,
      },
    };

    // Get all departments
    const departments = await Department.find().sort({
      createdAt: -1,
    });

    // Aggregate today's tokens department-wise
    const departmentReports = await Token.aggregate([
      {
        $match: dateFilter,
      },
      {
        $group: {
          _id: "$department",

          totalTokens: { $sum: 1 },

          waitingTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", "Waiting"] }, 1, 0],
            },
          },

          inProgressTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", "In Progress"] }, 1, 0],
            },
          },

          completedTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", "Completed"] }, 1, 0],
            },
          },

          cancelledTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0],
            },
          },

          skippedTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", "Skipped"] }, 1, 0],
            },
          },
        },
      },
    ]);

    // Calculate total tokens generated today
    const totalTokensToday = departmentReports.reduce(
      (total, department) => total + department.totalTokens,
      0,
    );

    // Include departments even when they have zero tokens
    const report = departments.map((department) => {
      const departmentName = department.name;

      const usage = departmentReports.find(
        (item) => item._id === departmentName,
      );

      const totalTokens = usage?.totalTokens || 0;

      return {
        department: departmentName,

        dailyLimit: DAILY_TOKEN_LIMIT,

        totalTokens,

        remainingTokens: Math.max(0, DAILY_TOKEN_LIMIT - totalTokens),

        waitingTokens: usage?.waitingTokens || 0,

        inProgressTokens: usage?.inProgressTokens || 0,

        completedTokens: usage?.completedTokens || 0,

        cancelledTokens: usage?.cancelledTokens || 0,

        skippedTokens: usage?.skippedTokens || 0,

        limitReached: totalTokens >= DAILY_TOKEN_LIMIT,
      };
    });

    // Include tokens belonging to departments not currently in
    // the Department collection, if any exist.
    const knownDepartmentNames = departments.map(
      (department) => department.name,
    );

    departmentReports.forEach((usage) => {
      if (!knownDepartmentNames.includes(usage._id)) {
        report.push({
          department: usage._id || "Unknown",

          dailyLimit: DAILY_TOKEN_LIMIT,

          totalTokens: usage.totalTokens,

          remainingTokens: Math.max(0, DAILY_TOKEN_LIMIT - usage.totalTokens),

          waitingTokens: usage.waitingTokens,

          inProgressTokens: usage.inProgressTokens,

          completedTokens: usage.completedTokens,

          cancelledTokens: usage.cancelledTokens,

          skippedTokens: usage.skippedTokens,

          limitReached: usage.totalTokens >= DAILY_TOKEN_LIMIT,
        });
      }
    });

    res.status(200).json({
      success: true,

      message: "Daily token report fetched successfully!",

      date: startOfDay.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),

      timezone: "Asia/Kolkata",

      dailyTokenLimit: DAILY_TOKEN_LIMIT,

      totalTokensToday,

      totalDepartments: report.length,

      departmentReports: report,
    });
  } catch (error) {
    console.error("Daily report error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch daily token report",
      error: error.message,
    });
  }
});

// DEPARTMENTS
router.get("/departments", async (req, res) => {
  try {
    const departments = await Department.find().sort({
      createdAt: -1,
    });

    res.json(departments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/departments", async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "Department name is required",
      });
    }

    const department = await Department.create({
      name,
      description,
    });

    res.status(201).json(department);
  } catch (error) {
    res.status(400).json({
      message:
        error.code === 11000 ? "Department already exists" : error.message,
    });
  }
});

router.patch("/departments/:id", async (req, res) => {
  try {
    const department = await Department.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      },
    );

    if (!department) {
      return res.status(404).json({
        message: "Department not found",
      });
    }

    res.json(department);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete("/departments/:id", async (req, res) => {
  try {
    const department = await Department.findByIdAndDelete(req.params.id);

    if (!department) {
      return res.status(404).json({
        message: "Department not found",
      });
    }

    res.json({
      message: "Department deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// SERVICES
router.get("/services", async (req, res) => {
  try {
    const services = await Service.find().sort({
      createdAt: -1,
    });

    res.json(services);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/services", async (req, res) => {
  try {
    const { name, department, description, dailyTokenLimit } = req.body;

    if (!name?.trim() || !department?.trim()) {
      return res.status(400).json({
        message: "Service name and department are required",
      });
    }

    const service = await Service.create({
      name,
      department,
      description,
      dailyTokenLimit,
    });

    res.status(201).json(service);
  } catch (error) {
    res.status(400).json({
      message:
        error.code === 11000
          ? "Service already exists in this department"
          : error.message,
    });
  }
});

router.patch("/services/:id", async (req, res) => {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!service) {
      return res.status(404).json({
        message: "Service not found",
      });
    }

    res.json(service);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete("/services/:id", async (req, res) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);

    if (!service) {
      return res.status(404).json({
        message: "Service not found",
      });
    }

    res.json({
      message: "Service deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// COUNTERS
router.get("/counters", async (req, res) => {
  try {
    const counters = await Counter.find().sort({
      createdAt: -1,
    });

    res.json(counters);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/counters", async (req, res) => {
  try {
    const { counterNumber, department, assignedStaff } = req.body;

    if (!counterNumber?.trim() || !department?.trim()) {
      return res.status(400).json({
        message: "Counter number and department are required",
      });
    }

    const counter = await Counter.create({
      counterNumber,
      department,
      assignedStaff,
    });

    res.status(201).json(counter);
  } catch (error) {
    res.status(400).json({
      message: error.code === 11000 ? "Counter already exists" : error.message,
    });
  }
});

router.patch("/counters/:id", async (req, res) => {
  try {
    const counter = await Counter.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!counter) {
      return res.status(404).json({
        message: "Counter not found",
      });
    }

    res.json(counter);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete("/counters/:id", async (req, res) => {
  try {
    const counter = await Counter.findByIdAndDelete(req.params.id);

    if (!counter) {
      return res.status(404).json({
        message: "Counter not found",
      });
    }

    res.json({
      message: "Counter deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
