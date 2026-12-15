create table users(email text primary key, password_hash text not null);
create table homes(id text primary key,name text not null,automation_enabled boolean not null default false);
create table home_members(home text references homes,email text references users,role text check(role in ('OWNER','MEMBER','VIEWER')),primary key(home,email));
create table rooms(home text references homes,name text,primary key(home,name));
create table devices(
 home text, id text, room text not null, name text not null, kind text not null, slot int, aliases text default '',
 enabled boolean not null default true, power boolean not null default false, level int not null default 0,
 reading text, metric text, boot text, seq bigint default -1, retired text[] not null default '{}',
 seen timestamptz, sampled timestamptz, connected boolean default false,
 primary key(home,id),unique(home,room,name),unique(home,slot),foreign key(home,room) references rooms);
create table commands(
 id text primary key, home text, device text, actor text references users, source text not null,
 request_key text not null, payload text not null, status text not null,
 issued timestamptz not null, expires timestamptz not null, acknowledged timestamptz,
 unique(actor,request_key),foreign key(home,device) references devices);
create unique index one_pending on commands(home,device) where status in ('PENDING','SENT');
create index history on commands(home,issued desc);
create table events(id bigserial primary key,command text references commands,kind text,at timestamptz default clock_timestamp(),details text);
create index event_command on events(command,id);
create table readings(home text,device text,boot text,seq bigint,metric text,value double precision,at timestamptz default clock_timestamp(),primary key(home,device,boot,seq,metric),foreign key(home,device) references devices);
create index latest on readings(home,device,at desc);
create table audit(id bigserial primary key,home text,actor text,action text,details text,at timestamptz default now());
create table rules(id text primary key,home text,owner text references users,device text,sensor text,
 enabled boolean default false,high int,low int,samples int,speed int,pause int,version int default 1,
 paused_until timestamptz,cooldown timestamptz, failures int default 0, status text default 'RULE_OFF',
 unique(home,device),foreign key(home,device) references devices,foreign key(home,sensor) references devices);
create table runs(id bigserial primary key,rule text references rules,at timestamptz default clock_timestamp(),seq bigint,value float,decision text,reason text,command text references commands);
create index runs_recent on runs(rule,id desc);
create table chats(id bigserial primary key,home text,actor text,session_id text,message text,answer text,command text,at timestamptz default now());
insert into homes(id,name) values ('home-a','Nhà của Minh'),('home-b','Nhà của An');
