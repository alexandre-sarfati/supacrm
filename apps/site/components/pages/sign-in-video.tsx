/** THE FIRST SIGN-IN, forty seconds without sound: nothing of it loads but the still until it is played. */
export function SignInVideo() {
  return (
    <video className="mt-4 w-full max-w-[320px] rounded-2xl" controls muted playsInline preload="none" poster="/demo/first-sign-in.jpg" width={600} height={1108} aria-label="Signing in from an assistant, adding one person, then asking about her">
      <source src="/demo/first-sign-in.mp4" type="video/mp4" />
    </video>
  );
}
