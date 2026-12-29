const REGION_LABELS = {
  protein: '단백질',
  sugar: '총당류',
  caffeine: '카페인',
  servingMl: '제공량',
  volumeMl: '총내용량',
}

export default function ScanPhoto({ src, alt, regions, activeField }) {
  const boxes = regions && typeof regions === 'object' ? Object.entries(regions) : []
  return (
    <div className="scan-photo-wrap">
      <img className="scan-photo" src={src} alt={alt} />
      {boxes.map(([field, box]) => (
        <span key={field}
          className={`scan-region${activeField === field ? ' active' : ''}`}
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.width * 100}%`,
            height: `${box.height * 100}%`,
          }}>
          {REGION_LABELS[field] || field}
        </span>
      ))}
    </div>
  )
}
