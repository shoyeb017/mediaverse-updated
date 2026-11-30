-- Temporary demo password reset. Only the original 11 imported USER accounts are targeted.
-- No company, admin, or newly registered user accounts are reset.
BEGIN;
INSERT INTO login(user_name,password,role,id)
SELECT u.user_name,'1234','USER',u.user_id FROM (SELECT u.user_id,u.user_name FROM users u
JOIN (VALUES (1234,'Siifu'),
(1235,'AlexR'),
(1236,'LaraC'),
(1237,'JohnDoe'),
(1238,'EmilyR'),
(1239,'PeterP'),
(1240,'MaryJ'),
(1241,'ClarkK'),
(1242,'TonyS'),
(1243,'BruceW'),
(1244,'NatashaR')) AS demo(user_id,user_name)
ON u.user_id=demo.user_id AND u.user_name=demo.user_name) u
ON CONFLICT(role,id) DO UPDATE SET user_name=EXCLUDED.user_name,password=EXCLUDED.password;
DELETE FROM app_sessions WHERE login_id IN (
 SELECT l.login_id FROM login l JOIN (SELECT u.user_id,u.user_name FROM users u
JOIN (VALUES (1234,'Siifu'),
(1235,'AlexR'),
(1236,'LaraC'),
(1237,'JohnDoe'),
(1238,'EmilyR'),
(1239,'PeterP'),
(1240,'MaryJ'),
(1241,'ClarkK'),
(1242,'TonyS'),
(1243,'BruceW'),
(1244,'NatashaR')) AS demo(user_id,user_name)
ON u.user_id=demo.user_id AND u.user_name=demo.user_name) u ON l.id=u.user_id WHERE l.role='USER'
);
COMMIT;
