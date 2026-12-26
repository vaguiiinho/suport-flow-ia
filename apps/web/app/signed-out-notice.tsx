import { loginPath } from "../lib/login-path";

/** Another tab for the login, because leaving this one would discard the text being written. */
export function SignedOutNotice({ nextPath }: { nextPath: string }) {
  return (
    <p className="error" role="alert">
      Seu login expirou. <a href={loginPath(nextPath)} target="_blank" rel="noreferrer">Entre de novo em outra aba</a> e volte aqui: seu texto continua nesta página.
    </p>
  );
}
