import { Icon } from './Icon';

interface Props {
  images: string[];
  name: string;
  className?: string;
  iconSize?: number;
  /** Load straight away, for the first big photo a visitor sees. */
  eager?: boolean;
}

/** Product photo filling its box, or the soft camera placeholder until she uploads one. */
export function ProductImage({ images, name, className = '', iconSize = 26, eager = false }: Props) {
  const src = images[0];
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-ph ${className}`}>
      {src ? (
        <img src={src} alt={name} loading={eager ? 'eager' : 'lazy'} decoding="async" className="zoom h-full w-full object-cover" />
      ) : (
        <Icon name="camera" size={iconSize} stroke={1.3} className="text-ph-icon" />
      )}
    </div>
  );
}
