const mongoose = require('mongoose');

const VALID_SCOPES = [
  'stocks:read',
  'analysis:run',
  'calculators:run',
  'trading:write',
];

const apiKeySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'API key name is required'],
      trim: true,
      minlength: [2, 'Key name must be at least 2 characters'],
      maxlength: [80, 'Key name cannot exceed 80 characters'],
    },
    keyPrefix: {
      type: String,
      required: true,
      trim: true,
    },
    keyHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    scopes: {
      type: [String],
      enum: VALID_SCOPES,
      default: ['stocks:read', 'analysis:run', 'calculators:run'],
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED'],
      default: 'ACTIVE',
      index: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    usageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.keyHash;
        return ret;
      },
    },
  }
);

apiKeySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('ApiKey', apiKeySchema);
module.exports.VALID_SCOPES = VALID_SCOPES;
