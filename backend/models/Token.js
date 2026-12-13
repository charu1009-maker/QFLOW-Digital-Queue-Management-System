const mongoose = require("mongoose");

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      unique: true,
    },

    citizenName: {
      type: String,
      required: true,
      trim: true,
    },

    mobileNumber: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    department: {
      type: String,
      required: true,
    },

    serviceType: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["Waiting", "In Progress", "Completed", "Skipped", "Cancelled"],
      default: "Waiting",
    },

    // Assigned service counter
    counterNumber: {
      type: String,
      default: null,
    },

    queuePosition: {
      type: Number,
      default: 0,
    },

    estimatedWaitTime: {
      type: Number,
      default: 0,
    },

    calledAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Token", tokenSchema);
