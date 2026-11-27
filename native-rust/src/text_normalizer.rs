/// Cleans English tech words, numbers, percentages, and timestamps into smooth
/// Bangla phonetic text ready for Sherpa-ONNX Bangla VITS TTS synthesis.

fn bangla_digit_to_ascii(ch: char) -> Option<char> {
    match ch {
        '০' => Some('0'),
        '১' => Some('1'),
        '২' => Some('2'),
        '৩' => Some('3'),
        '৪' => Some('4'),
        '৫' => Some('5'),
        '৬' => Some('6'),
        '৭' => Some('7'),
        '৮' => Some('8'),
        '৯' => Some('9'),
        '0'..='9' => Some(ch),
        _ => None,
    }
}

fn number_to_bangla_words(n: u64) -> String {
    const UNITS: [&str; 20] = [
        "শূন্য",
        "এক",
        "দুই",
        "তিন",
        "চার",
        "পাঁচ",
        "ছয়",
        "সাত",
        "আট",
        "নয়",
        "দশ",
        "এগারো",
        "বারো",
        "তেরো",
        "চৌদ্দ",
        "পনেরো",
        "ষোলো",
        "সতেরো",
        "আঠারো",
        "উনিশ",
    ];

    const TENS: [&str; 10] = [
        "", "", "বিশ", "ত্রিশ", "চল্লিশ", "পঞ্চাশ", "ষাট", "সত্তর", "আশি", "নব্বই",
    ];

    if n < 20 {
        return UNITS[n as usize].to_string();
    }

    if n < 100 {
        let ten = (n / 10) as usize;
        let rem = (n % 10) as usize;
        if rem == 0 {
            return TENS[ten].to_string();
        }
        return format!("{} {}", TENS[ten], UNITS[rem]);
    }

    if n < 1_000 {
        let hundreds = n / 100;
        let rem = n % 100;
        if rem == 0 {
            return format!("{} শত", UNITS[hundreds as usize]);
        }
        return format!("{} শত {}", UNITS[hundreds as usize], number_to_bangla_words(rem));
    }

    if n < 100_000 {
        let thousands = n / 1_000;
        let rem = n % 1_000;
        if rem == 0 {
            return format!("{} হাজার", number_to_bangla_words(thousands));
        }
        return format!(
            "{} হাজার {}",
            number_to_bangla_words(thousands),
            number_to_bangla_words(rem)
        );
    }

    // Large numeric tokens are read digit-by-digit for natural clarity
    n.to_string()
        .chars()
        .filter_map(|c| c.to_digit(10))
        .map(|d| UNITS[d as usize])
        .collect::<Vec<_>>()
        .join(" ")
}

fn try_convert_timestamp(token: &str) -> Option<String> {
    let clean = token.trim_matches(|c: char| matches!(c, ',' | '.' | '!' | '?'));
    let parts: Vec<&str> = clean.split(':').collect();
    if parts.len() != 2 {
        return None;
    }

    let hour_ascii: String = parts[0]
        .chars()
        .map(bangla_digit_to_ascii)
        .collect::<Option<String>>()?;
    let min_ascii: String = parts[1]
        .chars()
        .map(bangla_digit_to_ascii)
        .collect::<Option<String>>()?;

    let hour: u64 = hour_ascii.parse().ok()?;
    let minute: u64 = min_ascii.parse().ok()?;
    if hour > 23 || minute > 59 {
        return None;
    }

    let display_hour = if hour == 0 {
        12
    } else if hour > 12 {
        hour - 12
    } else {
        hour
    };

    if minute == 0 {
        Some(format!("{} টা", number_to_bangla_words(display_hour)))
    } else {
        Some(format!(
            "{} টা বেজে {} মিনিট",
            number_to_bangla_words(display_hour),
            number_to_bangla_words(minute)
        ))
    }
}

fn replace_english_phonetics(token: &str) -> Option<&'static str> {
    match token.to_lowercase().as_str() {
        "jarvis" => Some("জারভিস"),
        "os" => Some("ওএস"),
        "npu" => Some("এনপিইউ"),
        "cpu" => Some("সিপিইউ"),
        "ram" => Some("র‍্যাম"),
        "gb" => Some("জিবি"),
        "mb" => Some("এমবি"),
        "ms" => Some("মিলিসেকেন্ড"),
        "tts" => Some("টিটিএস"),
        "wifi" | "wi-fi" => Some("ওয়াইফাই"),
        "bluetooth" => Some("ব্লুটুথ"),
        "whatsapp" => Some("হোয়াটসঅ্যাপ"),
        "youtube" => Some("ইউটিউব"),
        "facebook" => Some("ফেসবুক"),
        "instagram" => Some("ইনস্টাগ্রাম"),
        "tiktok" => Some("টিকটক"),
        "gemini" => Some("জেমিনি"),
        "groq" => Some("গ্রক"),
        "openrouter" => Some("ওপেনরাউটার"),
        "api" => Some("এপিআই"),
        "byok" => Some("বিওয়াইওকে"),
        "alarm" => Some("অ্যালার্ম"),
        "timer" => Some("টাইমার"),
        "am" => Some("সকাল"),
        "pm" => Some("রাত"),
        "fps" => Some("এফপিএস"),
        "ok" | "okay" => Some("ঠিক আছে"),
        "ready" => Some("প্রস্তুত"),
        "lock" => Some("লক"),
        "study" => Some("স্টাডি"),
        _ => None,
    }
}

pub fn normalize_for_bangla_tts(raw_text: &str) -> String {
    let mut output_tokens: Vec<String> = Vec::new();

    for raw_token in raw_text.split_whitespace() {
        if let Some(ts) = try_convert_timestamp(raw_token) {
            output_tokens.push(ts);
            continue;
        }

        let trimmed = raw_token.trim_matches(|c: char| matches!(c, ',' | ';' | '"' | '\''));
        if trimmed.is_empty() {
            continue;
        }

        if let Some(phonetic) = replace_english_phonetics(trimmed) {
            output_tokens.push(phonetic.to_string());
            continue;
        }

        // Percentage handling (e.g. "20%" or "৮৬%")
        if let Some(num_part) = trimmed.strip_suffix('%') {
            if let Some(ascii) = num_part
                .chars()
                .map(bangla_digit_to_ascii)
                .collect::<Option<String>>()
            {
                if let Ok(val) = ascii.parse::<u64>() {
                    output_tokens.push(format!("{} শতাংশ", number_to_bangla_words(val)));
                    continue;
                }
            }
        }

        // Decimal handling (e.g. "3.42" or "8.00")
        if trimmed.contains('.') {
            let parts: Vec<&str> = trimmed.split('.').collect();
            if parts.len() == 2 {
                if let (Some(left), Some(right)) = (
                    parts[0].chars().map(bangla_digit_to_ascii).collect::<Option<String>>(),
                    parts[1].chars().map(bangla_digit_to_ascii).collect::<Option<String>>(),
                ) {
                    if let Ok(int_part) = left.parse::<u64>() {
                        let frac_words: Vec<String> = right
                            .chars()
                            .filter_map(|c| c.to_digit(10))
                            .map(|d| number_to_bangla_words(d as u64))
                            .collect();
                        if !frac_words.is_empty() {
                            output_tokens.push(format!(
                                "{} দশমিক {}",
                                number_to_bangla_words(int_part),
                                frac_words.join(" ")
                            ));
                            continue;
                        }
                    }
                }
            }
        }

        // Pure integer handling
        if let Some(ascii) = trimmed
            .chars()
            .map(bangla_digit_to_ascii)
            .collect::<Option<String>>()
        {
            if let Ok(val) = ascii.parse::<u64>() {
                output_tokens.push(number_to_bangla_words(val));
                continue;
            }
        }

        output_tokens.push(trimmed.to_string());
    }

    output_tokens.join(" ")
}
