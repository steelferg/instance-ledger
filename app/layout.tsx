import "./globals.css";
export const metadata = { title: "Instance Ledger — a Hevy companion", description: "Evidence-linked session grading with personal constraint profiles. Measure, stamp conditions, grade, adjust." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
