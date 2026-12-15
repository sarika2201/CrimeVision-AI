import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Incident category is required'],
      enum: ['Vandalism', 'Theft', 'Assault', 'Robbery', 'Burglary', 'Suspicious Activity', 'Traffic Hazard'],
      default: 'Suspicious Activity',
    },
    severity: {
      type: String,
      required: [true, 'Incident severity is required'],
      enum: ['Critical', 'High', 'Moderate', 'Low'],
      default: 'Moderate',
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    distance: {
      type: String,
      default: '0.1 mi away',
    },
    timestamp: {
      type: String,
      default: 'Just now',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    status: {
      type: String,
      enum: ['Dispatched', 'Investigating', 'Resolved', 'Monitoring'],
      default: 'Dispatched',
    },
    verified: {
      type: Boolean,
      default: false,
    },
    lat: {
      type: Number,
    },
    lng: {
      type: Number,
    },
    sector: {
      type: String,
      default: 'Downtown Sector Alpha',
    },
    authority: {
      type: String,
      default: 'Community Safety Team',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    evidenceUrls: [
      {
        type: String,
      },
    ],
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

export const Incident = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);
export default Incident;
