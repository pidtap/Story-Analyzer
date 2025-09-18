document.addEventListener('DOMContentLoaded', () => {
    // --- Lấy các phần tử DOM ---
    const settingsBtn = document.getElementById('settings-btn');
    const modal = document.getElementById('settings-modal');
    const closeBtn = document.querySelector('.close-btn');
    const saveApiKeyBtn = document.getElementById('save-api-key-btn');
    const apiKeyInput = document.getElementById('api-key-input');
    const analyzeBtn = document.getElementById('analyze-btn');
    const clearBtn = document.getElementById('clear-btn');
    const exportBtn = document.getElementById('export-btn');
    const storyInput = document.getElementById('story-input');
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const sceneModeSelect = document.getElementById('scene-mode-select');
    const manualSceneInputContainer = document.getElementById('manual-scene-input-container');
    const sceneCountInput = document.getElementById('scene-count-input');
    const progressIndicator = document.getElementById('progress-indicator');
    const progressText = document.getElementById('progress-text');
    const progressBar = document.getElementById('progress-bar');
    const inputModeRadios = document.querySelectorAll('input[name="input-mode"]');
    const pasteStorySection = document.getElementById('paste-story-section');
    const generateStorySection = document.getElementById('generate-story-section');
    const topicInput = document.getElementById('topic-input');
    const generateStoryBtn = document.getElementById('generate-story-btn');

    let analysisResultData = null;

    // --- Logic cho Modal Cài đặt ---
    settingsBtn.addEventListener('click', () => modal.style.display = 'block');
    closeBtn.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (event) => {
        if (event.target == modal) modal.style.display = 'none';
    });
    saveApiKeyBtn.addEventListener('click', () => {
        localStorage.setItem('geminiApiKey', apiKeyInput.value);
        modal.style.display = 'none';
        alert('Khóa API đã được lưu!');
    });
    if (localStorage.getItem('geminiApiKey')) {
        apiKeyInput.value = localStorage.getItem('geminiApiKey');
    }

    // --- Logic cho Tabs ---
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(item => item.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // --- Logic cho các nút hành động ---
    clearBtn.addEventListener('click', () => {
        storyInput.value = '';
        topicInput.value = '';
        analysisResultData = null;
        tabContents.forEach(content => content.innerHTML = '');
        tabs.forEach(t => t.classList.remove('active'));
        tabs[0].classList.add('active');
        tabContents.forEach(c => c.classList.remove('active'));
        tabContents[0].classList.add('active');
        exportBtn.classList.add('hidden');
    });

    analyzeBtn.addEventListener('click', analyzeStory);
    exportBtn.addEventListener('click', exportToExcel);
    sceneModeSelect.addEventListener('change', (e) => manualSceneInputContainer.classList.toggle('hidden', e.target.value !== 'manual'));
    inputModeRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            pasteStorySection.classList.toggle('hidden', radio.value !== 'paste');
            generateStorySection.classList.toggle('hidden', radio.value !== 'generate');
        });
    });

    generateStoryBtn.addEventListener('click', async () => {
        const topic = topicInput.value.trim();
        const apiKey = localStorage.getItem('geminiApiKey');
        if (!apiKey) return alert('Vui lòng vào "Cài đặt" để nhập Khóa API của bạn!');
        if (!topic) return alert('Vui lòng nhập chủ đề để AI tạo truyện!');
        generateStoryBtn.disabled = true;
        generateStoryBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i><span>Đang viết...</span>`;
        const model = 'gemini-1.5-flash-latest';
        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const prompt = `Viết một câu chuyện ngắn bằng tiếng Việt (khoảng 300-500 từ) dựa trên chủ đề: "${topic}".`;
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
            });
            if (!response.ok) throw new Error((await response.json()).error.message);
            const data = await response.json();
            const generatedStory = data.candidates[0]?.content?.parts[0]?.text;
            if (generatedStory) {
                storyInput.value = generatedStory;
                document.querySelector('input[name="input-mode"][value="paste"]').checked = true;
                pasteStorySection.classList.remove('hidden');
                generateStorySection.classList.add('hidden');
            }
        } catch (error) {
            alert(`Đã có lỗi xảy ra khi tạo truyện: ${error.message}`);
        } finally {
            generateStoryBtn.disabled = false;
            generateStoryBtn.innerHTML = `<i class="fas fa-wand-magic-sparkles"></i><span>Tạo truyện</span>`;
        }
    });

    async function getEstimatedReadingTime(story) {
        return Math.ceil(story.split(/\s+/).length / 3);
    }
    
    function startCooldown() {
        let seconds = 60;
        analyzeBtn.disabled = true;
        const originalText = analyzeBtn.innerHTML;
        const interval = setInterval(() => {
            seconds--;
            analyzeBtn.innerHTML = `🚀 Vui lòng chờ... (${seconds}s)`;
            if (seconds <= 0) {
                clearInterval(interval);
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = originalText;
            }
        }, 1000);
    }

    async function analyzeStory() {
        const story = storyInput.value.trim();
        const apiKey = localStorage.getItem('geminiApiKey');
        if (!apiKey || !story) return alert('Vui lòng nhập Khóa API và câu chuyện!');

        analyzeBtn.disabled = true;
        clearBtn.disabled = true;
        settingsBtn.disabled = true;
        exportBtn.classList.add('hidden');
        progressIndicator.classList.remove('hidden');
        progressText.innerText = 'Bước 1/2: Ước tính thời lượng...';
        progressBar.style.width = '10%';

        try {
            const numberOfScenes = sceneModeSelect.value === 'auto'
                ? Math.max(1, Math.ceil(await getEstimatedReadingTime(story) / 8))
                : parseInt(sceneCountInput.value, 10) || 10;
            
            progressText.innerText = `Bước 2/2: Phân tích và tạo ${numberOfScenes} kịch bản...`;
            progressBar.style.width = '50%';
            
            const model = 'gemini-1.5-flash-latest';
            const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            
            // =================================================================
            // === PROMPT NÂNG CẤP TƯ DUY ĐẠO DIỄN HÌNH ẢNH ===
            // =================================================================
            const prompt = `
                Bạn là một Đạo diễn Hình ảnh (Cinematographer) và Kỹ sư Kịch bản Hình ảnh (Prompt Engineer) chuyên nghiệp. Nhiệm vụ của bạn là chuyển thể một câu chuyện thành bộ dữ liệu sản xuất với chất lượng điện ảnh.

                **QUY TẮC TỐI THƯỢNG:**
                1.  **NGÔN NGỮ:** TOÀN BỘ NỘI DUNG TRẢ VỀ PHẢI LÀ **TIẾNG VIỆT**.
                2.  **SỐ LƯỢNG:** PHẢI TẠO RA CHÍNH XÁC **${numberOfScenes}** PHÂN CẢNH.
                3.  **CÚ PHÁP JSON:** Luôn đảm bảo JSON hợp lệ.

                **YÊU CẦU ĐỊNH DẠNG ĐẦU RA (JSON SCHEMA):**
                {
                  "danh_sach_nhan_vat": [{
                    "ten": "string",
                    "ho_so_goc": { "thong_tin_co_ban": "string", "ngoai_hinh_chi_tiet": "string", "phong_cach_trang_phuc": "string", "diem_nhan_nhan_dien": "string" },
                    "prompt_chan_dung": "string"
                  }],
                  "danh_sach_phan_canh": [{
                    "tom_tat_canh": "string",
                    "prompt_anh": "string",
                    "prompt_video": "string"
                  }]
                }

                **HƯỚNG DẪN TƯ DUY ĐẠO DIỄN HÌNH ẢNH (BẮT BUỘC ÁP DỤNG):**
                Khi tạo prompt, bạn phải mô tả chi tiết và chuyên sâu:
                - **[Bối cảnh]:** Không chỉ là "trong rừng", mà phải là "trong một khu rừng tre rậm rạp lúc hoàng hôn, ánh nắng vàng xuyên qua kẽ lá, bụi bay trong không khí".
                - **[Ánh sáng]:** Không chỉ là "ánh sáng ấm", mà phải là "ánh sáng viền (rim light) màu vàng kim từ mặt trời lặn, tạo khối kịch tính (dramatic) trên nhân vật, vùng tối sâu".
                - **[Bố cục & Góc nhìn]:** Sử dụng thuật ngữ chuyên nghiệp. Ảnh: "trung cảnh (medium shot), nhân vật ở trung tâm, quy tắc 1/3". Video: "máy quay theo dõi từ phía sau (tracking shot), chuyển sang lia máy chậm (slow pan) để lộ ra..."

                **QUY TRÌNH LÀM VIỆC:**

                **1. BƯỚC 1 - TẠO "HỒ SƠ GỐC" NHÂN VẬT:**
                   - Với mỗi nhân vật, điền ĐẦY ĐỦ thông tin bằng **Tiếng Việt** vào object "ho_so_goc".

                **2. BƯỚC 2 - TẠO PROMPT TỔNG HỢP THEO MẪU:**
                   - Tạo ra các prompt hoàn chỉnh, mượt mà bằng **Tiếng Việt** theo định dạng [Key: Value].
                   - **QUY TẮC ĐỒNG NHẤT NHÂN VẬT:** Khi tạo prompt cho cảnh, **BẮT BUỘC** phải bắt đầu bằng cách lấy và ghép các thông tin **[Định danh nhân vật]**, **[Ngoại hình]**, **[Đặc điểm độc nhất]**, và **[Trang phục hoặc phụ kiện]** từ "hồ sơ gốc" của nhân vật đó.
                   - Tuân thủ nghiêm ngặt **MẪU PROMPT TỔNG HỢP** bằng **Tiếng Việt** sau đây:

                **MẪU PROMPT TỔNG HỢP (BẮT BUỘC SỬ DỤNG LÀM KHUÔN MẪU):**
                [Định danh nhân vật: một chiến binh samurai Nhật Bản, khoảng 30 tuổi]
                [Ngoại hình: khuôn mặt góc cạnh, ánh mắt sắc bén, tóc búi kiểu chonmage, có một vết sẹo nhỏ trên lông mày trái]
                [Đặc điểm độc nhất: vết sẹo trên lông mày trái]
                [Trang phục hoặc phụ kiện: mặc bộ giáp samurai truyền thống màu xanh đậm, đeo thanh katana bên hông]
                [Tư thế & Biểu cảm: tư thế thủ thế vững chãi, biểu cảm tập trung cao độ]
                [Hành động / Chuyển động: (Chỉ cho Video) đang chạy nhanh qua khu rừng, rút kiếm dứt khoát]
                [Bối cảnh: trong một khu rừng tre cao vút lúc hoàng hôn, mặt đất phủ đầy lá khô]
                [Phong cách: siêu thực, 8K, điện ảnh, chân dung quang học, tỉ lệ 16:9]
                [Ánh sáng: ánh sáng viền màu vàng kim của giờ vàng (golden hour), tạo bóng đổ dài, tương phản cao]
                [Bố cục: trung cảnh theo dõi (medium tracking shot), chuyển động chậm (slow motion) khi rút kiếm]
                [Thời lượng: (Chỉ cho Video) 8 giây]
                [Âm thanh: (Chỉ cho Video) nhạc nền hùng tráng (epic orchestra), tiếng xào xạc của lá tre]
                [Prompt loại trừ: mờ, lỗi, méo mặt, thừa chi, watermark, chữ]

                ---
                **Câu chuyện cần phân tích:**
                "${story}"
            `;

            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: "application/json" }
                }),
            });

            if (!response.ok) {
                analyzeBtn.disabled = false; 
                const errorData = await response.json();
                throw new Error(`Lỗi API: ${errorData.error.message}`);
            }
            const data = await response.json();
            progressBar.style.width = '100%';
            progressText.innerText = 'Hoàn tất!';
            
            let rawJsonText = data.candidates[0].content.parts[0].text;
            const startIndex = rawJsonText.indexOf('{');
            const endIndex = rawJsonText.lastIndexOf('}');
            if (startIndex === -1 || endIndex === -1) {
                throw new Error("Không tìm thấy JSON object hợp lệ trong phản hồi của AI.");
            }
            const jsonString = rawJsonText.substring(startIndex, endIndex + 1);
            const cleanedJsonText = jsonString.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
            analysisResultData = JSON.parse(cleanedJsonText);
            
            const characters = analysisResultData.danh_sach_nhan_vat || [];
            const scenes = analysisResultData.danh_sach_phan_canh || [];

            displayCharacters(characters);
            displayPortraitPrompts(characters);
            displayResults(scenes);

            if (characters.length > 0 || scenes.length > 0) {
                exportBtn.classList.remove('hidden');
            }
            
            startCooldown(); 

        } catch (error) {
            console.error("Lỗi khi gọi API:", error);
            alert(`Đã xảy ra lỗi khi phân tích. \n\nChi tiết: ${error}`);
            analyzeBtn.disabled = false;
        } finally {
            setTimeout(() => {
                progressIndicator.classList.add('hidden');
                progressBar.style.width = '0%';
                clearBtn.disabled = false;
                settingsBtn.disabled = false;
            }, 1000);
        }
    }
    
    function displayCharacters(characters) {
        const characterInfoDiv = document.getElementById('character-info');
        characterInfoDiv.innerHTML = '';
        if (!characters || characters.length === 0) {
            return characterInfoDiv.innerHTML = '<p>Không tìm thấy thông tin nhân vật nào.</p>';
        }
        characters.forEach(char => {
            const profile = char.ho_so_goc || {};
            characterInfoDiv.innerHTML += `
                <div class="character-card">
                    <h3>👤 ${char.ten || 'Không tên'}</h3>
                    <ul class="details-list">
                        <li><strong>Thông tin cơ bản:</strong> ${profile.thong_tin_co_ban || ''}</li>
                        <li><strong>Ngoại hình chi tiết:</strong> ${profile.ngoai_hinh_chi_tiet || ''}</li>
                        <li><strong>Phong cách & Trang phục:</strong> ${profile.phong_cach_trang_phuc || ''}</li>
                        <li><strong>Điểm nhấn nhận diện:</strong> ${profile.diem_nhan_nhan_dien || ''}</li>
                    </ul>
                </div>`;
        });
    }

    function displayPortraitPrompts(characters) {
        const portraitPromptDiv = document.getElementById('portrait-prompt');
        portraitPromptDiv.innerHTML = '';
        const portraitTab = document.querySelector('[data-tab="portrait-prompt"]');
        if (portraitTab) portraitTab.classList.remove('hidden');

        if (!characters || characters.length === 0) {
            portraitPromptDiv.innerHTML = '<p>Không có nhân vật để tạo prompt chân dung.</p>';
            if (portraitTab) portraitTab.classList.add('hidden');
            return;
        }

        characters.forEach(char => {
            portraitPromptDiv.innerHTML += `
                <div class="prompt-card scene">
                    <div class="scene-header">
                        <h3>🖼️ Chân dung: ${char.ten || 'Không tên'}</h3>
                        <button class="copy-btn" title="Copy prompt"><i class="far fa-copy"></i></button>
                    </div>
                    <pre class="prompt-text">${char.prompt_chan_dung || 'Không có dữ liệu'}</pre>
                </div>
            `;
        });
    }

    function displayResults(scenes) {
        const analysisResultDiv = document.getElementById('analysis-result');
        const imagePromptDiv = document.getElementById('image-prompt');
        const videoPromptDiv = document.getElementById('video-prompt');
        analysisResultDiv.innerHTML = imagePromptDiv.innerHTML = videoPromptDiv.innerHTML = '';

        if (!scenes || scenes.length === 0) {
            return analysisResultDiv.innerHTML = '<p>Không có phân cảnh nào được phân tích.</p>';
        }

        scenes.forEach((scene, index) => {
            analysisResultDiv.innerHTML += `
                <div class="prompt-card scene">
                    <div class="scene-header"><h3>🎬 Tóm tắt: Cảnh ${index + 1}</h3></div>
                    <p>${scene.tom_tat_canh || 'Không có dữ liệu'}</p>
                </div>`;
            
            imagePromptDiv.innerHTML += `
                <div class="prompt-card scene">
                    <div class="scene-header">
                        <h3>🎨 Kịch bản Ảnh: Cảnh ${index + 1}</h3>
                        <button class="copy-btn" title="Copy kịch bản ảnh"><i class="far fa-copy"></i></button>
                    </div>
                    <pre class="prompt-text">${scene.prompt_anh || 'Không có dữ liệu'}</pre>
                </div>`;

            videoPromptDiv.innerHTML += `
                <div class="prompt-card scene">
                    <div class="scene-header">
                        <h3>🎥 Kịch bản Video: Cảnh ${index + 1}</h3>
                        <button class="copy-btn" title="Copy kịch bản video"><i class="far fa-copy"></i></button>
                    </div>
                    <pre class="prompt-text">${scene.prompt_video || 'Không có dữ liệu'}</pre>
                </div>`;
        });
    }

    document.body.addEventListener('click', function(event) {
        const copyBtn = event.target.closest('.copy-btn');
        if (copyBtn) {
            const card = copyBtn.closest('.prompt-card');
            const promptTextElement = card.querySelector('.prompt-text');
            if (promptTextElement) {
                navigator.clipboard.writeText(promptTextElement.innerText.trim()).then(() => {
                    copyBtn.innerHTML = '<i class="fas fa-check"></i>';
                    copyBtn.classList.add('copied');
                    setTimeout(() => {
                        copyBtn.innerHTML = '<i class="far fa-copy"></i>';
                        copyBtn.classList.remove('copied');
                    }, 1500);
                }).catch(err => console.error('Không thể copy: ', err));
            }
        }
    });

    function exportToExcel() {
        if (!analysisResultData) return alert('Không có dữ liệu để xuất!');

        const workbook = XLSX.utils.book_new();
        const characters = analysisResultData.danh_sach_nhan_vat || [];
        const scenes = analysisResultData.danh_sach_phan_canh || [];

        const charData = characters.map(c => ({
            'Tên': c.ten,
            'Thông tin cơ bản': c.ho_so_goc?.thong_tin_co_ban,
            'Ngoại hình': c.ho_so_goc?.ngoai_hinh_chi_tiet,
            'Phong cách': c.ho_so_goc?.phong_cach_trang_phuc,
            'Điểm nhấn': c.ho_so_goc?.diem_nhan_nhan_dien,
            'Prompt Chân dung': c.prompt_chan_dung
        }));
        const wsChars = XLSX.utils.json_to_sheet(charData);
        XLSX.utils.book_append_sheet(workbook, wsChars, 'Hồ sơ Nhân vật');

        const sceneData = scenes.map((s, i) => ({
            'Cảnh': `Cảnh ${i + 1}`,
            'Tóm tắt': s.tom_tat_canh,
            'Prompt Ảnh': s.prompt_anh,
            'Prompt Video': s.prompt_video,
        }));
        const wsScenes = XLSX.utils.json_to_sheet(sceneData);
        XLSX.utils.book_append_sheet(workbook, wsScenes, 'Kịch bản Phân cảnh');

        XLSX.writeFile(workbook, 'TaleAnalysis_KichBanChiTiet.xlsx');
    }
});