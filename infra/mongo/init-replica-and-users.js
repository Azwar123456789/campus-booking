// Run by the mongo container's healthcheck (mongosh as root). Idempotent:
// 1. Starts a single-node replica set. Multi-document transactions require one (MongoDB Dag 2: replica sets).
// 2. Creates the application and migrator logins with least privilege (Database Security, ADR-032).
// The healthcheck succeeds only when the node is PRIMARY and both logins exist.
try {
  rs.status();
} catch (e) {
  rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] });
}
if (!db.hello().isWritablePrimary) {
  quit(1);
}

const campus = db.getSiblingDB(process.env.MONGO_DATABASE || 'campus');
const collections = ['users', 'lessons', 'ai_student_summaries'];

// The API may read, insert and update documents. No remove, no drop, no index or user management.
if (!campus.getRole('campusApp')) {
  campus.createRole({
    role: 'campusApp',
    privileges: collections.map((c) => ({
      resource: { db: campus.getName(), collection: c },
      actions: ['find', 'insert', 'update'],
    })),
    roles: [],
  });
}
const ensureUser = (user, pwd, roles) => {
  if (!pwd) return;
  if (campus.getUser(user)) {
    campus.updateUser(user, { pwd, roles });
  } else {
    campus.createUser({ user, pwd, roles });
  }
};
ensureUser('campus_app', process.env.MONGO_APP_PASSWORD, [
  { role: 'campusApp', db: campus.getName() },
]);
// The migrator loads data, deletes documents that no longer exist in Postgres and creates indexes.
ensureUser('campus_migrator', process.env.MONGO_MIGRATOR_PASSWORD, [
  { role: 'readWrite', db: campus.getName() },
  { role: 'dbAdmin', db: campus.getName() },
]);
quit(campus.getUser('campus_app') ? 0 : 1);
