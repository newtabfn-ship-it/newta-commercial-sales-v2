import mongoose, { Schema, model, models } from "mongoose";
import { enquiryIntents, preferredSalesChannels } from "@/lib/enquiryClassification";

const EnquirySchema = new Schema(
  {
    intent: {
      type: String,
      enum: enquiryIntents.map(option => option.value),
    },

    preferredSalesChannel: {
      type: String,
      enum: preferredSalesChannels.map(option => option.value),
    },

    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: "Equipment",
    },

    equipmentTitle: {
      type: String,
      default: "",
    },

    referenceNumber: {
  type: String,
  default: "",
},

    name: {
      type: String,
      required: true,
    },

    company: {
      type: String,
      default: "",
    },

    phone: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
    },

    province: {
      type: String,
      default: "",
    },

    message: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["New", "Read"],
      default: "New",
    },
  },
  {
    timestamps: true,
  }
);

export default models.Enquiry ||
  model("Enquiry", EnquirySchema);
