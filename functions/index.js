const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

exports.sendTaskUpdateNotification = functions.https.onCall(async (data, context) => {
  // 1. Ensure user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }

  const senderId = context.auth.uid;
  const taskId = data.taskId;
  const status = data.status || "Task updated";
  const targetUserId = data.userId || senderId; // 👈 if you pass target userId from Android

  // 2. Get target user’s FCM token
  const userDoc = await admin.firestore()
    .collection("scanner_x_users")
    .doc(targetUserId)
    .get();

  const token = userDoc.get("fcmToken");

  if (!token) {
    console.log(`No token found for user ${targetUserId}`);
    return { success: false, message: "No FCM token found" };
  }

  // 3. Build payload
  const message = {
    token: token,
    notification: {
      title: "Task Status Updated",
      body: "A task has been updated. Check the app for details.",
    },
    data: {
      taskId: taskId,
      status: status,
      senderId: senderId,
      timestamp: String(Date.now()),
    },
  };

  // 4. Send push notification
  try {
    await admin.messaging().send(message);
    console.log(`Notification sent to ${targetUserId}`);
    return { success: true };
  } catch (error) {
    console.error("Error sending message:", error);
    throw new functions.https.HttpsError("internal", "Failed to send notification");
  }
});
