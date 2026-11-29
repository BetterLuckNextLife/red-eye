import { RedEye } from "../../components/RedEye";
import { LoginForm } from "../../components/LoginForm";

export function LoginPage() {
    return (
        <div className="loginPage">
            <RedEye />
            <h1>Вход в RedEye</h1>
            <LoginForm/>
        </div>
    );
}
