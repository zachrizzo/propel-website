import { Guide } from "@/components/Guide";
import { publicPageMetadata } from "@/lib/seo";

const path = "/how-to-auto-apply-to-jobs";
const title = "How to auto-apply to jobs in Chrome";
const intro = "You can automate the form and still decide what goes to the employer. Start with one job, turn on manual review, and check the completed application before you send it.";
export const metadata = publicPageMetadata({
  path, title, article: true,
  description: "Set up Propel in Chrome, choose a resume, review answers, and check whether your application was submitted. Includes settings for manual review.",
});

const steps = [
  ["Add Propel and sign in", "Install Propel Job Agent from the Chrome Web Store. Open the Extensions menu in Chrome, select Propel, and sign in with the account you want to use for applications."],
  ["Check your resume and profile", "Add the resume you want the employer to receive. Check your email address, phone number, employment dates, and links. Save answers that apply across jobs. Leave role-specific questions for the application."],
  ["Choose who sends the form", "In Chrome Web Store version 2.7.9, Auto-submit starts on. Turn it off in Settings to review and submit the form yourself. If you’re using the new panel preview, keep Review before sending on in Profile. Check the setting before you start."],
  ["Open a job and start filling", "Go to a posting on a job board or an employer’s career site. Start the application in Propel’s side panel. It can follow multiple steps, select options, and upload your resume. If the employer asks a new question, answer it in the panel. Complete any required sign-in or human check."],
  ["Review the employer’s form", "Check the role, location, file name, and answers about availability, work authorization, and pay. Correct anything that needs attention. In the new panel preview, Request changes lets you describe an edit and review the updated draft."],
  ["Check for confirmation", "After sending, look for a confirmation page or email from the employer. If the result is unclear, check your application on the employer’s site before trying again."],
] as const;

export default function SetupGuide() {
  return <Guide {...{ path, title, intro, steps }} howTo/>;
}
