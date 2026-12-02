-- Seed default admin account (password: admin123) idempotently
INSERT INTO public.users (username, password, role)
VALUES ('admin', '$2a$10$o5oTyR5vU7j/2aMVV.Ywke5jQSNy0i4got5bX7.fVEfEcDZv2fMzO', 'admin')
ON CONFLICT (username) DO NOTHING;
