const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

const tokenRoutes = require("./routes/tokenRoutes");
const adminRoutes = require("./routes/adminRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(cors({ origin: true }));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "QFLOW Backend API is running successfully!",
    status: "Active",
  });
});

// Login does not require a database connection
app.use("/api/auth", authRoutes);

// Connect database before other API requests
app.use(async (req, res, next) => {
  if (!req.path.startsWith("/api/")) {
    return next();
  }

  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection failed:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

app.use("/api/tokens", tokenRoutes);
app.use("/api/admin", adminRoutes);

if (require.main === module) {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`QFLOW server running on port ${PORT}`);
  });
}

module.exports = app;
