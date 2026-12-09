/** Signature drapeau : vert, jaune, rouge. Une seule fois par écran. */
export function SignatureDrapeau({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex gap-1 ${className}`}>
      <span className="h-[5px] w-[22px] rounded-full bg-vert" />
      <span className="h-[5px] w-[22px] rounded-full bg-jaune" />
      <span className="h-[5px] w-[22px] rounded-full bg-rouge" />
    </div>
  );
}
