"use client";

import { useState } from "react";
import { ACTIONS, actionsFor, type PanelUser, ROLE_LABEL, type UserAction, userErrorMessage } from "../../../lib/user";
import { ConfirmDialog } from "../confirm-dialog";
import { usePanelRequest } from "../use-panel-request";
import { NewUserDialog } from "./new-user-dialog";

type Pending = { user: PanelUser; action: UserAction };

export function UsersSection({ currentUserId, initialUsers }: { currentUserId: string; initialUsers: PanelUser[] }) {
  const request = usePanelRequest();
  const [users, setUsers] = useState(initialUsers);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [notice, setNotice] = useState<string>();

  async function run({ user, action }: Pending): Promise<string | undefined> {
    const { path, body, done } = ACTIONS[action];
    const response = await request(`/users/${user.id}/${path}`, "PATCH", body);
    const result = (await response.json().catch(() => undefined)) as (PanelUser & { code?: string }) | undefined;
    if (!response.ok || !result) return userErrorMessage(response.status, result?.code);
    setUsers((current) => current.map((item) => (item.id === result.id ? result : item)));
    setNotice(`${user.login} ${done}`);
    return undefined;
  }

  function created(user: PanelUser) {
    setUsers((current) => [...current, user].sort((a, b) => a.login.localeCompare(b.login)));
    setNotice(`${user.login} criado como ${ROLE_LABEL[user.role].toLowerCase()}.`);
    setCreating(false);
  }

  return (
    <>
      <div className="section-heading">
        <h2>Usuários</h2>
        <button type="button" onClick={() => { setNotice(undefined); setCreating(true); }}>Novo usuário</button>
      </div>
      <p className="notice" role="status">{notice}</p>
      <ul className="user-list">
        {users.map((user) => (
          <li className={user.status === "DISABLED" ? "user-row disabled" : "user-row"} key={user.id}>
            <div className="user-identity">
              <strong>{user.login}</strong>
              <div className="badges">
                <span className={`badge ${user.role.toLowerCase()}`}>{ROLE_LABEL[user.role]}</span>
                {user.status === "DISABLED" && <span className="badge off">Desativado</span>}
                {user.id === currentUserId && <span className="badge">Você</span>}
              </div>
            </div>
            <div className="card-actions">
              {user.role === "DEMO" && <small>Controlado pelo servidor</small>}
              {actionsFor(user, currentUserId).map((action) => (
                <button
                  key={action}
                  className={action === "DISABLE" ? "secondary-button danger-text" : "secondary-button"}
                  type="button"
                  aria-label={`${ACTIONS[action].label}: ${user.login}`}
                  onClick={() => { setNotice(undefined); setPending({ user, action }); }}
                >
                  {ACTIONS[action].label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {creating && <NewUserDialog request={request} onCreated={created} onClose={() => setCreating(false)} />}
      {pending && (
        <ConfirmDialog
          title={ACTIONS[pending.action].label}
          confirmLabel={ACTIONS[pending.action].label}
          danger={pending.action === "DISABLE"}
          onConfirm={() => run(pending)}
          onClose={() => setPending(undefined)}
        >
          <strong>{pending.user.login}</strong> {ACTIONS[pending.action].description}
        </ConfirmDialog>
      )}
    </>
  );
}
