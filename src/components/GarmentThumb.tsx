import type { Garment } from '../core/types';
import { Picture } from './Picture';

export const GarmentThumb = ({ garment, onClick, pressed }: { garment: Garment; onClick: () => void; pressed?: boolean }) => (
  <button className="thumb" aria-pressed={pressed} onClick={onClick}>
    <i className={garment.category}><Picture id={garment.imageId} cutout={garment.cutout} alt="" /></i>
    <em>{garment.name}</em>
  </button>
);
