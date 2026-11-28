import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { adminBase, isAuthed } from "@/lib/admin/auth";
import { loginAction } from "../actions";
import { ActionForm, Submit } from "../Forms";

export default async function Login() {
  if (await isAuthed()) redirect(adminBase());
  return (
    <div className="adm-login">
      <ActionForm action={loginAction} className="adm-login-card">
                  <>
            <div className="adm-brand"><Logo id="admlogin" tagline={false} /><small>ورود به پنل مدیریت</small></div>
            <label className="adm-field"><span>رمز عبور</span><input type="password" name="password" autoComplete="current-password" required autoFocus /></label>
            <Submit>ورود</Submit>
          </>
      </ActionForm>
    </div>
  );
}
