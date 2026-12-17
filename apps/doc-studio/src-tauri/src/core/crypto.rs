use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use hmac::Hmac;
use pbkdf2::pbkdf2;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::Sha256;

const PBKDF2_ITERS: u32 = 100_000;

#[derive(Debug, Serialize, Deserialize)]
pub struct EncryptedEnvelope {
    pub encrypted: bool,
    pub kdf: String,
    pub salt: String,
    pub nonce: String,
    pub ciphertext: String,
}

fn derive_key(password: &str, salt: &[u8]) -> [u8; 32] {
    let mut key = [0u8; 32];
    let _ = pbkdf2::<Hmac<Sha256>>(password.as_bytes(), salt, PBKDF2_ITERS, &mut key);
    key
}

pub fn encrypt_json(plaintext: &str, password: &str) -> Result<String, String> {
    if password.is_empty() {
        return Err("Mật khẩu không được để trống.".to_string());
    }
    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    let mut rng = rand::thread_rng();
    rng.fill_bytes(&mut salt);
    rng.fill_bytes(&mut nonce_bytes);

    let key = derive_key(password, &salt);
    let cipher = Aes256Gcm::new_from_slice(&key)
        .map_err(|e| format!("Lỗi khởi tạo mã hóa AES-256: {}", e))?;
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| format!("Lỗi mã hóa tài liệu: {}", e))?;

    let env = EncryptedEnvelope {
        encrypted: true,
        kdf: "pbkdf2-hmac-sha256".to_string(),
        salt: BASE64.encode(salt),
        nonce: BASE64.encode(nonce_bytes),
        ciphertext: BASE64.encode(ciphertext),
    };
    serde_json::to_string_pretty(&env).map_err(|e| format!("Lỗi tuần tự hóa gói mã hóa: {}", e))
}

pub fn is_encrypted_envelope(raw: &str) -> bool {
    serde_json::from_str::<EncryptedEnvelope>(raw)
        .map(|e| e.encrypted)
        .unwrap_or(false)
}

pub fn decrypt_json(raw: &str, password: &str) -> Result<String, String> {
    let env: EncryptedEnvelope = serde_json::from_str(raw)
        .map_err(|_| "Gói dữ liệu mã hóa không hợp lệ.".to_string())?;
    let salt = BASE64
        .decode(env.salt.trim())
        .map_err(|_| "Salt mã hóa không hợp lệ.".to_string())?;
    let nonce_bytes = BASE64
        .decode(env.nonce.trim())
        .map_err(|_| "Nonce mã hóa không hợp lệ.".to_string())?;
    let ciphertext = BASE64
        .decode(env.ciphertext.trim())
        .map_err(|_| "Dữ liệu mã hóa không hợp lệ.".to_string())?;

    if nonce_bytes.len() != 12 {
        return Err("Nonce mã hóa sai độ dài.".to_string());
    }

    let key = derive_key(password, &salt);
    let cipher = Aes256Gcm::new_from_slice(&key)
        .map_err(|e| format!("Lỗi khởi tạo giải mã AES-256: {}", e))?;
    let nonce = Nonce::from_slice(&nonce_bytes);
    let plaintext = cipher
        .decrypt(nonce, ciphertext.as_ref())
        .map_err(|_| "Mật khẩu không đúng hoặc file đã bị thay đổi.".to_string())?;

    String::from_utf8(plaintext).map_err(|_| "Nội dung giải mã không phải UTF-8 hợp lệ.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_aes256_encrypt_decrypt_and_wrong_password() {
        let plain = r#"{"title":"Hợp đồng mật","html":"<p>Tiếng Việt có dấu</p>"}"#;
        let enc = encrypt_json(plain, "mat-khau-123").unwrap();
        assert!(is_encrypted_envelope(&enc));
        assert!(!enc.contains("Hợp đồng mật"));

        let dec = decrypt_json(&enc, "mat-khau-123").unwrap();
        assert_eq!(dec, plain);

        let wrong = decrypt_json(&enc, "sai-mat-khau");
        assert!(wrong.is_err());
    }
}
