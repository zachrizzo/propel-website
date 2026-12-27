import { Guide } from "@/components/Guide";
import { publicPageMetadata } from "@/lib/seo";

const path = "/job-application-agent";
const title = "What is a job application agent?";
const intro = "A job application agent uses your profile, resume, and saved answers to complete steps on an employer’s website. You choose the role. The agent handles tasks like uploading your resume and answering familiar questions across multiple pages.";

export const metadata = publicPageMetadata({
  title, path, article: true,
  description: "Compare a job application agent with Chrome autofill. See how Propel handles resume uploads, screening questions, multi-page forms, and review.",
});

const tasks = [
  ["Name and address", "Suggests saved contact details", "Uses your application profile"],
  ["Work history", "You copy entries from your resume", "Reads your resume to fill in relevant fields"],
  ["Screening questions", "You enter each answer", "Can reuse a saved answer even if the wording changes"],
  ["Resume upload", "You choose a file for each form", "Attaches the resume you selected"],
  ["Next page", "You continue through the form", "Can follow steps and pause when it needs your help"],
];

const steps = [
  ["When is an agent worth using?", "If you’re entering the same employment dates and uploading the same resume on several sites, an agent can take that repeat work off your plate. For a short form that only asks for your name and email, your browser may already have everything you need."],
  ["What still needs your judgment?", "A question about willingness to relocate depends on the role. A request for salary expectations might depend on the city. Check which answers you want to reuse, and review anything specific to the employer before sending."],
  ["What happens on a multi-page form?", "A job you find on LinkedIn or Indeed may lead to an employer’s own application site. Propel can follow the form through contact details, work history, and screening questions. You may need to sign in, complete a verification step, or finish a field yourself."],
  ["How do I know if an application went through?", "Check the employer’s confirmation page or email. In the new Propel dashboard, Submitted records a confirmed submission. Already applied records a previous application. Unconfirmed means you should check before retrying."],
] as const;

export default function AgentGuide() {
  return (
    <Guide {...{ path, title, intro, steps }}>
      <div className="portal-card overflow-hidden">
        <table className="w-full table-fixed text-left text-sm leading-relaxed">
          <caption className="p-5 text-left text-xl font-semibold tracking-tight text-cream">Chrome’s saved contact info compared with Propel</caption>
          <thead className="bg-[#eaf3ff] text-iris-700">
            <tr>{["Task", "Chrome contact autofill", "Propel"].map(name => <th key={name} className="p-2 sm:p-4" scope="col">{name}</th>)}</tr>
          </thead>
          <tbody>{tasks.map(([task, chrome, propel]) => (
            <tr key={task} className="border-t border-ink-600 align-top">
              <th className="break-words p-2 font-semibold text-cream sm:p-4" scope="row">{task}</th>
              <td className="p-2 sm:p-4">{chrome}</td><td className="p-2 sm:p-4">{propel}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed">
        This comparison covers <a href="https://support.google.com/chrome/answer/142893" className="underline underline-offset-4">Chrome’s saved contact information</a>.
        Other browser features depend on your settings and region.
      </p>
    </Guide>
  );
}
