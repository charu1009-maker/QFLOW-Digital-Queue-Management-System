const mongoose = require("mongoose");

const queueSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "main",
    },
    isPaused: {
      type: Boolean,
      default: false,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    resumedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Queue", queueSchema);
