import { SignOut } from "./SignOut";

export function NotAdmin({ email }: { email: string }) {
  return (
    <div className="wrap">
      <p className="dim mono">RINGMASTER</p>
      <h1>Not for you, sorry</h1>
      <p>You&rsquo;re signed in as <b>{email}</b>. Only the ringmaster can open this page.</p>
      <SignOut />
    </div>
  );
}
