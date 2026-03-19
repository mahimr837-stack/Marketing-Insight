export async function sendPushNotification(
  tokens: string[],
  body: string,
  title: string = "Time Capsule"
): Promise<void> {
  if (tokens.length === 0) return;

  const messages = tokens.map((to) => ({ to, title, body, sound: "default" }));

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error("Push notification failed:", err);
  }
}
