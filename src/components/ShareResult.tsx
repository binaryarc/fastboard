// 결과 공유 버튼. 휴대폰의 공유 창을 열고, 없는 브라우저에서는 글을 복사한다. 서버로는 아무것도 보내지 않는다.
import { useState } from 'preact/hooks';
import { resultText } from '../lib/score/result';
import type { HistoryEntry } from '../lib/score/storage';

export default function ShareResult({ entry }: { entry: HistoryEntry }) {
  const [message, setMessage] = useState('');

  const share = async () => {
    const text = resultText(entry, location.origin + location.pathname);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage('결과를 복사했습니다. 메신저에 붙여 넣으세요.');
      }
    } catch (e) {
      // 공유 창을 그냥 닫은 경우(AbortError)는 알릴 것이 없다
      if ((e as Error).name !== 'AbortError') setMessage('이 브라우저에서는 결과를 공유할 수 없습니다.');
    }
  };

  return (
    <>
      <button onClick={share}>결과 공유</button>
      {message && (
        <p class="muted share-note" role="status">
          {message}
        </p>
      )}
    </>
  );
}
