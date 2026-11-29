import { useState } from 'react';
import { Button } from '../Kuif/Button';
import { Textbox } from '@kaspersky/hexa-ui/input';
import { ActionButton } from '@kaspersky/hexa-ui/action-button';
import { PasswordHide, PasswordShow } from '@kaspersky/hexa-ui-icons/16';

function passwordIcon(visible) {
    const label = visible ? 'Скрыть пароль' : 'Показать пароль';
    return <ActionButton aria-label={label} title={label} icon={visible ? <PasswordHide aria-hidden /> : <PasswordShow aria-hidden />} />;
}

export const LoginForm = () => {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const submit = async event => {
        event.preventDefault();
        setError('');
        setBusy(true);
        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ password }).toString(),
            });
            if (response.status >= 500) throw new Error('Что-то с сервером');
            if (response.status === 403) throw new Error('Запрос блокирован');
            const data = await response.json();
            if (data.status === 'Logged in') window.location.assign('/');
            else setError(data.error || 'Не удалось войти');
        } catch (error) {
            setError(error.message || 'Нет соединения с сервером');
        } finally {
            setBusy(false);
        }
    };
    return (
        <form onSubmit={submit} aria-busy={busy}>
            <div>
                <label htmlFor="password">Пароль</label>
                <Textbox.Password name="password" id="password" value={password} onChange={setPassword}
                    iconRender={passwordIcon} validationStatus={error ? 'error' : 'default'} aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined} autoComplete="current-password" />
            </div>
            {error && <div className="errorMessage" id="login-error" role="alert">{error}</div>}
            <Button className="login-submit" mode="primary" type="submit" loading={busy}>Войти</Button>
        </form>
    );
};
