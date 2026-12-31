import { Download, ExternalLink, Printer } from 'lucide-react';

const Block = ({ title, children }) => (
  <section>
    <h3 className="mb-3 border-b border-ink/10 pb-2 text-xs font-bold uppercase tracking-[.18em] text-accent">{title}</h3>
    {children}
  </section>
);

const period = (e) => [e.startDate, e.endDate || (e.startDate && 'Present')].filter(Boolean).join(' – ');

// Built from the same content as the rest of the site, so it never goes out of date.
// An uploaded PDF, if there is one, is offered as the download.
export default function ResumeView({ data }) {
  const { hero = {}, contact = {}, social = {}, resume = {}, about = {}, text: t } = data.settings;
  const skills = data.skills.reduce((all, s) => ({ ...all, [s.category]: [...(all[s.category] || []), s.name] }), {});
  const projects = [...data.projects].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 4);
  const links = [
    contact.email && [contact.email, `mailto:${contact.email}`],
    contact.phone && [contact.phone, `tel:${contact.phone}`],
    social.github && [social.github.replace(/^https?:\/\/(www\.)?/, ''), social.github],
    social.linkedin && ['LinkedIn', social.linkedin],
  ].filter(Boolean);

  return (
    <div>
      {resume.note && <p className="no-print mb-4 text-ink/70">{resume.note}</p>}
      <div className="no-print mb-6 flex flex-col gap-3 sm:flex-row">
        {resume.file ? (
          <>
            <a className="btn-primary" href="/api/resume/download"><Download size={16} /> {t.downloadPdf}</a>
            <a className="btn-ghost" href={resume.file} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {t.viewPdf}</a>
          </>
        ) : (
          // The print dialog's "Save as PDF" produces a copy of the resume below.
          <button type="button" className="btn-primary" onClick={() => {
            document.body.classList.add('print-resume');
            window.addEventListener('afterprint', () => document.body.classList.remove('print-resume'), { once: true });
            window.print();
          }}><Printer size={16} /> {t.printResume}</button>
        )}
      </div>

      <article id="resume-sheet" className="card !p-0 overflow-hidden">
        <header className="bg-ink p-6 text-bg sm:p-8">
          <h3 className="text-2xl font-extrabold sm:text-3xl">{hero.name}</h3>
          <p className="mt-1 text-sm text-bg/75">{hero.designation}</p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {links.map(([label, href]) => <li key={href}><a className="break-all underline-offset-4 hover:underline" href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{label}</a></li>)}
            {contact.location && <li>{contact.location}</li>}
          </ul>
        </header>
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-8">
            <Block title={t.resumeProfile}><p className="text-sm leading-6 text-ink/75">{hero.intro || about.intro}</p></Block>
            {!!data.experience.length && (
              <Block title={t.resumeExperience}>
                <ul className="space-y-4">
                  {data.experience.map((e) => (
                    <li key={e.id}>
                      <p className="font-bold">{e.title} · {e.company}</p>
                      <p className="text-xs text-ink/55">{[e.employmentType, period(e)].filter(Boolean).join(' · ')}</p>
                      <ul className="mt-1 list-disc pl-5 text-sm text-ink/75">{[...(e.responsibilities || []), ...(e.achievements || [])].map((x) => <li key={x}>{x}</li>)}</ul>
                    </li>
                  ))}
                </ul>
              </Block>
            )}
            {!!projects.length && (
              <Block title={t.resumeProjects}>
                <ul className="space-y-4">
                  {projects.map((p) => (
                    <li key={p.id} className="break-inside-avoid">
                      <p className="font-bold">{p.title}</p>
                      <p className="text-sm leading-6 text-ink/75">{p.summary}</p>
                      <p className="text-xs text-ink/55">{(p.tech || []).join(' · ')}</p>
                      {(p.liveUrl || p.githubUrl) && <a className="break-all text-xs text-accent underline" href={p.liveUrl || p.githubUrl} target="_blank" rel="noreferrer">{p.liveUrl || p.githubUrl}</a>}
                    </li>
                  ))}
                </ul>
              </Block>
            )}
          </div>
          <div className="space-y-8">
            <Block title={t.resumeSkills}>
              <dl className="space-y-3 text-sm">
                {Object.entries(skills).map(([category, names]) => (
                  <div key={category}><dt className="font-semibold">{category}</dt><dd className="leading-6 text-ink/70">{names.join(', ')}</dd></div>
                ))}
              </dl>
            </Block>
            {!!data.education.length && (
              <Block title={t.resumeEducation}>
                <ul className="space-y-3 text-sm">{data.education.map((e) => <li key={e.id}><p className="font-semibold">{e.degree}</p><p className="text-ink/70">{[e.institution, period(e), e.grade].filter(Boolean).join(' · ')}</p></li>)}</ul>
              </Block>
            )}
            {!!data.certifications.length && (
              <Block title={t.resumeCertifications}>
                <ul className="space-y-2 text-sm">{data.certifications.map((c) => <li key={c.id}><b>{c.title}</b> <span className="text-ink/70">{[c.provider, c.date].filter(Boolean).join(' · ')}</span></li>)}</ul>
              </Block>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
