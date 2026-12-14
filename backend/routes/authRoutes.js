const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();

router.post("/login", (req, res) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Username, password and role are required",
      });
    }

    if (!["staff", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid login role",
      });
    }

    const expectedUsername =
      role === "admin"
        ? process.env.ADMIN_USERNAME
        : process.env.STAFF_USERNAME;

    const expectedPassword =
      role === "admin"
        ? process.env.ADMIN_PASSWORD
        : process.env.STAFF_PASSWORD;

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured",
      });
    }

    if (!expectedUsername || !expectedPassword) {
      return res.status(500).json({
        success: false,
        message: "Login credentials are not configured",
      });
    }

    if (username.trim() !== expectedUsername || password !== expectedPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    const token = jwt.sign(
      {
        username: expectedUsername,
        role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h" },
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      role,
      username: expectedUsername,
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});

module.exports = router;
