import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Alert title is required'],
      trim: true,
    },
    severity: {
      type: String,
      enum: ['Critical', 'High', 'Moderate', 'Low'],
      default: 'High',
    },
    category: {
      type: String,
      default: 'System Broadcast',
    },
    location: {
      type: String,
      default: 'Citywide',
    },
    description: {
      type: String,
      required: [true, 'Alert description is required'],
    },
    sector: {
      type: String,
      default: 'All Sectors',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

export const Alert = mongoose.models.Alert || mongoose.model('Alert', alertSchema);
export default Alert;
