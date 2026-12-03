import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { Notification } from "../models/notification.model.js";

export async function listNotifications(request: Request, response: Response, next: NextFunction) {
  if (!request.authUser) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const notifications = await Notification.find({
      user: new mongoose.Types.ObjectId(request.authUser.id),
    })
      .select("order type message readAt createdAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    response.json({ data: notifications });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(request: Request, response: Response, next: NextFunction) {
  if (!request.authUser) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  const notificationId = request.params.notificationId;
  if (typeof notificationId !== "string" || !mongoose.isValidObjectId(notificationId)) {
    response.status(400).json({ error: "Invalid notification ID" });
    return;
  }
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        user: new mongoose.Types.ObjectId(request.authUser.id),
      },
      { $set: { readAt: new Date() } },
      { new: true },
    ).select("order type message readAt createdAt");
    if (!notification) {
      response.status(404).json({ error: "Notification not found" });
      return;
    }
    response.json({ data: notification });
  } catch (error) {
    next(error);
  }
}
