import { db } from '../database';
import { User } from '../../../shared/types';

export class UserRepo {
  static getById(id: string): User | null {
    return (db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User) || null;
  }

  static getByEmail(email: string): User | null {
    return (db.prepare('SELECT * FROM users WHERE email = ?').get(email) as User) || null;
  }

  static create(user: User): User {
    db.prepare(`
      INSERT INTO users (id, name, email, role, court_station, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(user.id, user.name, user.email, user.role, user.court_station, new Date().toISOString());

    return user;
  }

  static updateName(id: string, name: string): User | null {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, id);
    return UserRepo.getById(id);
  }

  static listAll(): User[] {
    return db.prepare('SELECT * FROM users ORDER BY name ASC').all() as User[];
  }

  static getAppSetting(key: string): string | null {
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  static setAppSettingIfAbsent(key: string, value: string): boolean {
    const result = db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO NOTHING`
      )
      .run(key, value, new Date().toISOString());
    return result.changes > 0;
  }

  static deleteAppSetting(key: string): void {
    db.prepare('DELETE FROM app_settings WHERE key = ?').run(key);
  }
}
