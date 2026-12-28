import "./snowfall.css";
export default function Snowfall({ preview = false }: { preview?: boolean }) {
  return (
    <div aria-hidden="true" className={preview ? "snowfall snow-sample" : "snowfall"}>
      {Array.from({ length: preview ? 16 : 54 }, (_, i) => {
        const duration = 10 + ((i * 7) % 13);
        return (
          <span
            key={i}
            style={{
              left: ((i * 61.8034) % 100) + "%",
              fontSize: (preview ? 9 : 12) + ((i * 7) % 11),
              animationDuration: duration + "s",
              animationDelay: -((i * 0.381966) % 1) * duration + "s",
              opacity: 0.45 + (i % 6) * 0.09,
            }}
          >
            ❄︎
          </span>
        );
      })}
    </div>
  );
}
