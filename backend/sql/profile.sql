/* Profile photo (aur Super Admin ka mobile) ke liye naye columns. SIRF EK BAAR chalao. */
USE multivendor_saas;

ALTER TABLE super_admins
  ADD COLUMN mobile VARCHAR(15) NULL AFTER email,
  ADD COLUMN profile_image VARCHAR(255) NULL;

ALTER TABLE admins
  ADD COLUMN profile_image VARCHAR(255) NULL;

ALTER TABLE customers
  ADD COLUMN profile_image VARCHAR(255) NULL;
