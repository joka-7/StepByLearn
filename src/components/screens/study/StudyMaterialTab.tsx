import {
  ArrowUpRight,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Play,
  Video,
  Volume2,
} from "lucide-react";
import { useState, type ReactElement } from "react";
import type { ContentType, PathStep } from "../../../domain/types";
import { useI18n } from "../../../i18n/context";

interface Props {
  step: PathStep;
}

/** overlayIcon reflects the actual action (play vs. open) so a text step never looks like a video. */
const TYPE_META: Record<ContentType, { icon: ReactElement; overlayIcon: ReactElement }> = {
  video: {
    icon: <Video className="h-3.5 w-3.5" />,
    overlayIcon: <Play className="h-4 w-4 text-white fill-current" />,
  },
  podcast: {
    icon: <Volume2 className="h-3.5 w-3.5" />,
    overlayIcon: <Play className="h-4 w-4 text-white fill-current" />,
  },
  text: {
    icon: <FileText className="h-3.5 w-3.5" />,
    overlayIcon: <ArrowUpRight className="h-4 w-4 text-white" />,
  },
};

/** Extracts a YouTube video ID from common URL shapes, or null if not YouTube. */
function youtubeThumbnail(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.slice(1);
      return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v") ?? u.pathname.split("/embed/")[1];
      return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * The step's study material: a link to real content on the web, matching the
 * step's format, plus any supplementary resource links. Nothing here is
 * generated or hosted in-app — it's just curated pointers to external material.
 */
export function StudyMaterialTab({ step }: Props) {
  const { t } = useI18n();
  const meta = TYPE_META[step.type];
  const thumbnail = step.materialUrl ? youtubeThumbnail(step.materialUrl) : null;
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const noteFor = (url: string) =>
    step.explanation?.linkNotes.find((entry) => entry.url === url)?.note;
  const primaryNote = noteFor(step.materialUrl);

  return (
    <div className="space-y-6" id="desk_material_tab">
      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <Info className="h-3 w-3 shrink-0" />
        <span>{t.linksNotVerified}</span>
      </p>

      {step.materialUrl ? (
        <div className="p-5 bg-gradient-to-br from-blue-950/40 to-slate-950 rounded-2xl border border-blue-500/20">
          <div className="flex flex-col sm:flex-row gap-5">
            <a
              href={step.materialUrl}
              target="_blank"
              rel="noreferrer"
              className="sm:w-56 shrink-0 relative aspect-video rounded-xl overflow-hidden bg-slate-800 flex items-center justify-center group"
            >
              {thumbnail && thumbnail !== failedThumbnail ? (
                <img
                  src={thumbnail}
                  alt=""
                  onError={() => setFailedThumbnail(thumbnail)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-blue-400/60">{meta.icon}</div>
              )}
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                <div className="h-10 w-10 rounded-full bg-blue-600/90 flex items-center justify-center shadow-lg">
                  {meta.overlayIcon}
                </div>
              </div>
            </a>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-blue-400 font-mono mb-2">
                {meta.icon}
                <span>{t.primaryMaterial}</span>
              </div>
              <p className="text-sm font-bold text-white">{step.materialTitle || step.title}</p>
              {step.description && (
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{step.description}</p>
              )}
              {primaryNote && (
                <p className="text-xs text-blue-200/90 mt-2 leading-relaxed" dir="auto">
                  {primaryNote}
                </p>
              )}
              <a
                href={step.materialUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg transition-colors"
              >
                <span>{t.materialAction[step.type]}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center py-10 bg-slate-950 rounded-xl border border-slate-800">
          <Info className="h-8 w-8 text-slate-700 mx-auto mb-2" />
          <p className="text-xs text-slate-400">{t.noMaterialLink}</p>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">
          {t.additionalResources}
        </h4>

        {step.resources.length === 0 ? (
          <div className="text-center py-8 bg-slate-950 rounded-xl border border-slate-800">
            <p className="text-xs text-slate-500">{t.noResources}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {step.resources.map((res, idx) => {
              const cardClass = `p-4 border rounded-xl space-y-3 block transition-all ${
                res.url
                  ? "bg-slate-950 border-slate-800 hover:border-slate-700"
                  : "bg-slate-950/60 border-slate-900"
              }`;
              const inner = (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-blue-400 uppercase bg-blue-500/15 border border-blue-500/20 px-2 py-0.5 rounded capitalize">
                      {t.typeNames[res.type]}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {res.duration}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      {res.title}
                      {res.url && <ExternalLink className="h-3 w-3 text-slate-500 shrink-0" />}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">{res.description}</p>
                    {noteFor(res.url) && (
                      <p className="text-[11px] text-blue-200/90 mt-1.5" dir="auto">
                        {noteFor(res.url)}
                      </p>
                    )}
                  </div>
                </>
              );
              return res.url ? (
                <a key={idx} href={res.url} target="_blank" rel="noreferrer" className={cardClass}>
                  {inner}
                </a>
              ) : (
                <div key={idx} className={cardClass}>
                  {inner}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
