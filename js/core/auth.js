document.addEventListener("DOMContentLoaded", async () => {
    const status = document.getElementById("authStatus");
    const login = document.getElementById("githubLogin");
    const logout = document.getElementById("githubLogout");
    if (!status || !login || !logout) return;
    if (!deutonrayDb) { status.textContent = "Авторизация недоступна"; login.disabled = true; return; }
    if (!["http:", "https:"].includes(location.protocol)) { status.textContent = "Для входа откройте сайт через HTTP(S)"; login.disabled = true; return; }
    function display(session) {
        login.hidden = !!session;
        logout.hidden = !session;
        status.textContent = session ? "Вход выполнен; права владельца ещё не настроены" : "Вход не выполнен";
    }
    deutonrayDb.auth.onAuthStateChange((_event, session) => display(session));
    login.onclick = async () => {
        login.disabled = true;
        try {
            const {error} = await deutonrayDb.auth.signInWithOAuth({provider:"github", options:{redirectTo:location.origin + location.pathname}});
            if (error) throw error;
        } catch(e) { status.textContent = "Ошибка входа: " + e.message; login.disabled = false; }
    };
    logout.onclick = async () => {
        const {error} = await deutonrayDb.auth.signOut();
        if (error) status.textContent = "Ошибка выхода: " + error.message;
    };
    const {data,error} = await deutonrayDb.auth.getSession();
    if (error) status.textContent = "Ошибка сессии: " + error.message;
    else display(data.session);
});
