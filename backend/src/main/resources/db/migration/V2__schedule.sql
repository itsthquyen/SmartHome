create table schedules(
 id text primary key,home text,device text,actor text references users,
 due timestamptz not null,requested_power boolean not null,status text not null default 'WAITING',
 command text references commands,created timestamptz default now(),
 foreign key(home,device) references devices);
create index schedules_due on schedules(due) where status='WAITING';
create index schedule_history on schedules(home,actor,created desc);
