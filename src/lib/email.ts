import nodemailer from "nodemailer";

function getTransport() {
  const host = process.env.SMTP_HOST || "mail.ekhayatech.co.za";
  const user = process.env.SMTP_USER || "hello@ekhayatech.co.za";
  const pass = process.env.SMTP_PASSWORD;
  const port = Number(process.env.SMTP_PORT || "465");
  if (!host || !user || !pass || !Number.isFinite(port)) {
    throw new Error("SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASSWORD.");
  }
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
}

export async function sendVerificationEmail(to: string, token: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = new URL("/elevate/verify/", appUrl);
  verifyUrl.searchParams.set("token", token);
  const from = process.env.SMTP_FROM || "Ekhaya Technologies <hello@ekhayatech.co.za>";
  await getTransport().sendMail({
    from,
    to,
    subject: "Verify your Ekhaya Elevate account",
    text: `Welcome to Ekhaya Elevate. Verify your email address: ${verifyUrl.toString()}\n\nThis link expires in 24 hours. If you did not create this account, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#12172b"><p style="font-weight:800;letter-spacing:2px;color:#3157d5">EKHAYA ELEVATE</p><h1>Verify your email address</h1><p>Confirm your email to activate your Ekhaya Elevate merchant account.</p><p><a href="${verifyUrl.toString()}" style="display:inline-block;background:#3157d5;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none">Verify email</a></p><p>This link expires in 24 hours. If you did not create this account, ignore this email.</p></div>`,
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const resetUrl = new URL("/elevate/reset-password/", appUrl);
  resetUrl.searchParams.set("token", token);
  const from = process.env.SMTP_FROM || "Ekhaya Technologies <hello@ekhayatech.co.za>";
  await getTransport().sendMail({
    from, to, subject: "Reset your Ekhaya Elevate password",
    text: `Use this link to reset your Ekhaya Elevate password: ${resetUrl.toString()}\n\nThis link expires in 60 minutes. If you did not request a reset, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#12172b"><p style="font-weight:800;letter-spacing:2px;color:#3157d5">EKHAYA ELEVATE</p><h1>Reset your password</h1><p>We received a request to reset your Ekhaya Elevate password.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;background:#3157d5;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none">Reset password</a></p><p>This link expires in 60 minutes. If you did not request this, ignore the email.</p></div>`,
  });
}

export async function sendDeploymentOtpEmail(to: string, code: string) {
  const from = process.env.SMTP_FROM || "Ekhaya Technologies <hello@ekhayatech.co.za>";
  await getTransport().sendMail({
    from, to, subject: "Ekhaya Elevate deployment authorisation code",
    text: `Your Ekhaya Elevate deployment authorisation code is ${code}. It expires in 10 minutes and can be used once. If you did not request this code, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#12172b"><p style="font-weight:800;letter-spacing:2px;color:#3157d5">EKHAYA ELEVATE</p><h1>Deployment authorisation</h1><p>Enter this one-time code in Deployment Control:</p><p style="font-size:32px;font-weight:800;letter-spacing:10px">${code}</p><p>This code expires in 10 minutes, allows up to 5 attempts and can only be used once.</p><p>If you did not request this code, ignore this email.</p></div>`,
  });
}
