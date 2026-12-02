import type { Face } from '../study/faces'

export function FaceList({ faces, speak }: { faces: Face[]; speak: ((text: string) => void) | null }) {
  return (
    <>
      {faces.map((f, i) => (
        <div key={`${f.kind}-${i}`} className={`face face-${f.kind}`}>
          <span lang={f.lang} dir={f.dir}>
            {f.text}
          </span>
          {f.speakable && speak && (
            <button className="speak" onClick={() => speak(f.text)} aria-label={`Listen: ${f.text}`} title="Listen">
              🔊
            </button>
          )}
        </div>
      ))}
    </>
  )
}

export default function CardView({
  front,
  back,
  revealed,
  speak,
}: {
  front: Face[]
  back: Face[]
  revealed: boolean
  speak: ((text: string) => void) | null
}) {
  return (
    <div className="card-view">
      <FaceList faces={front} speak={speak} />
      {revealed && (
        <>
          <hr className="divider" />
          <FaceList faces={back} speak={speak} />
        </>
      )}
    </div>
  )
}
