"use client";

export default function PrintReportButton() {
  return <button className="auth-button" onClick={() => window.print()} type="button">Print / Save as PDF</button>;
}
