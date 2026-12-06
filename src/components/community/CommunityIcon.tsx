interface Props {
  name: string;
  icon: string | null;
  accentColor: string | null;
  size?: number;
}

/** Icono cuadrado de la comunidad; sin imagen, su inicial sobre su color. */
export default function CommunityIcon({ name, icon, accentColor, size = 48 }: Props) {
  return (
    <span
      className="flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-border font-gabarito font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: icon ? '#ffffff' : (accentColor ?? '#212834') }}
    >
      {icon ? <img src={icon} alt="" className="h-full w-full object-cover" /> : name[0]?.toUpperCase()}
    </span>
  );
}
