import type { Face } from '../study/faces'
import { speakGerman } from '../study/speech'

export function FaceList({ faces, voice }: { faces: Face[]; voice: SpeechSynthesisVoice | null }) {
  return (
    <>
      {faces.map((f, i) => (
        <div key={`${f.kind}-${i}`} className={`face face-${f.kind}`}>
          <span lang={f.lang} dir={f.dir}>
            {f.text}
          </span>
          {f.speakable && voice && (
            <button className="speak" onClick={() => speakGerman(f.text, voice)} aria-label={`Listen: ${f.text}`} title="Listen">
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
  voice,
}: {
  front: Face[]
  back: Face[]
  revealed: boolean
  voice: SpeechSynthesisVoice | null
}) {
  return (
    <div className="card-view">
      <FaceList faces={front} voice={voice} />
      {revealed && (
        <>
          <hr className="divider" />
          <FaceList faces={back} voice={voice} />
        </>
      )}
    </div>
  )
}
