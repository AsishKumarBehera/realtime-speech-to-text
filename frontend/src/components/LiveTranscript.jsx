import { useEffect, useRef } from 'react';

export default function LiveTranscript({ finals, interim, active }) {
  const boxRef = useRef(null);

  // Keep the newest text in view
  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [finals, interim]);

  const empty = finals.length === 0 && !interim;

  return (
    <div className="transcript" ref={boxRef} aria-live="polite">
      {empty ? (
        <p className="placeholder">{active ? 'Listening… start speaking' : 'Your words will appear here.'}</p>
      ) : (
        <p>
          {finals.join(' ')}
          {interim && <span className="interim"> {interim}</span>}
          {active && <span className="caret" />}
        </p>
      )}
    </div>
  );
}
