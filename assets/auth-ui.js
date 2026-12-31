import { supabase } from './supabase-client.js';

const panel = document.querySelector('[data-auth-panel]');
const profileSummary = document.querySelector('[data-profile-summary]');

if (panel) {
    const status = document.createElement('p');
    status.className = 'auth-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function showError(error) {
        status.textContent = error ? `Ошибка авторизации: ${error.message}` : '';
    }

    function makeButton(label, action) {
        const button = document.createElement('button');
        button.className = 'auth-button';
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', async () => {
            button.disabled = true;
            showError(null);
            try {
                await action();
            } catch (error) {
                showError(error);
            } finally {
                button.disabled = false;
            }
        });
        return button;
    }

    function render(user) {
        panel.replaceChildren();
        panel.append(status);

        if (!user) {
            const signIn = makeButton('Войти через Google', async () => {
                const { error } = await supabase.auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: `${location.origin}${location.pathname}${location.search}` },
                });
                if (error) throw error;
            });
            panel.append(signIn);
            if (profileSummary) profileSummary.textContent = 'Войдите через Google, чтобы открыть профиль.';
            return;
        }

        const identity = user.user_metadata?.full_name
            || user.user_metadata?.name
            || user.email
            || 'Пользователь';
        const userLabel = document.createElement('span');
        userLabel.className = 'auth-user';
        userLabel.textContent = identity;

        const signOut = makeButton('Выйти', async () => {
            const { error } = await supabase.auth.signOut({ scope: 'local' });
            if (error) throw error;
        });

        panel.append(userLabel, signOut);
        if (profileSummary) {
            profileSummary.textContent = user.email
                ? `Вы вошли как ${identity} (${user.email}).`
                : `Вы вошли как ${identity}.`;
        }
    }

    supabase.auth.onAuthStateChange((_event, session) => render(session?.user ?? null));

    supabase.auth.getSession().then(({ data, error }) => {
        if (error) showError(error);
        render(data?.session?.user ?? null);
    }).catch(showError);
}
