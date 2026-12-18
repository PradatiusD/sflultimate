export default function BeachBashVideo ({ controls = false, className, style }) {
  return (
    <video
      aria-label={controls ? 'Beach Bash tournament highlights' : undefined}
      autoPlay={!controls}
      muted={!controls}
      loop={!controls}
      playsInline
      controls={controls}
      poster="/images/beach-mixed-action.jpg"
      preload={controls ? 'metadata' : undefined}
      className={className}
      style={style}
    >
      <source src="https://d137pw2ndt5u9c.cloudfront.net/beach-bash-media/2026-mobile.mp4"
        type="video/mp4" media="(max-width: 768px)" />
      <source src="https://d137pw2ndt5u9c.cloudfront.net/beach-bash-media/2026-desktop.mp4"
        type="video/mp4" />
    </video>
  )
}
