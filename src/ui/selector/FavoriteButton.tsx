import { Star } from '../tv/icons';

interface Props {
  /** Whether the Channel is a Favorito now. */
  favorite: boolean;
  onToggle(): void;
  class?: string;
}

/**
 * ★ on a Channel's row (pointer and touch): marks or unmarks the Favorito. It sits
 * inside a tappable row, so its click does not tune the Channel.
 */
export function FavoriteButton(props: Props) {
  const label = () => (props.favorite ? 'Quitar de Favoritos' : 'Agregar a Favoritos');
  return (
    <button
      type="button"
      tabIndex={-1}
      class={props.class}
      aria-label={label()}
      title={label()}
      data-favorite={props.favorite}
      onClick={(event) => {
        event.stopPropagation();
        props.onToggle();
      }}
    >
      <Star filled={props.favorite} />
    </button>
  );
}
