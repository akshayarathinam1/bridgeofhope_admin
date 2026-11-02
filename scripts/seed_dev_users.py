"""
Create local test accounts for the admin dashboard. Development database only.

Run from bridge-of-hope-backend:
    python manage.py shell -c "exec(open('../bridgeofhope_admin/scripts/seed_dev_users.py').read())"
"""
from django.conf import settings
from django.contrib.auth import get_user_model

assert settings.DEBUG, "Refusing to seed test users outside DEBUG."

User = get_user_model()

TEST_USERS = [
    # username, password, is_superuser
    ("dev_superadmin", "Hope-dev-super-2026", True),
    ("dev_staff", "Hope-dev-staff-2026", False),
]

for username, password, is_super in TEST_USERS:
    user, _ = User.objects.get_or_create(username=username, defaults={"first_name": username.split("_")[1].title()})
    user.is_staff = True
    user.is_superuser = is_super
    user.is_active = True
    user.set_password(password)
    user.save()
    print(f"ready: {username} ({'superadmin' if is_super else 'staff'})")
