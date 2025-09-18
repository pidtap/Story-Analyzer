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
    const sceneCountInput = document.getElementById('scene-count-input');
    const suggestScenesBtn = document.getElementById('suggest-scenes-btn');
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
    settingsBtn.addEventListener('click', () => {
        apiKeyInput.value = localStorage.getItem('geminiApiKey') || '';
        modal.style.display = 'block';
    });
    closeBtn.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (event) => {
        if (event.target == modal) modal.style.display = 'none';
    });
    saveApiKeyBtn.addEventListener('click', () => {
        localStorage.setItem('geminiApiKey', apiKeyInput.value.trim());
        modal.style.display = 'none';
        alert('Khóa API Gemini đã được lưu!');
    });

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
        sceneCountInput.value = 5;
    });

    analyzeBtn.addEventListener('click', analyzeStory);
    exportBtn.addEventListener('click', exportToExcel);
    
    inputModeRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            pasteStorySection.classList.toggle('hidden', radio.value !== 'paste');
            generateStorySection.classList.toggle('hidden', radio.value !== 'generate');
        });
    });

    // --- LOGIC NÚT GỢI Ý SỐ PHÂN CẢNH ---
    function calculateDefaultScenes() {
        const storyText = storyInput.value;
        if (!storyText.trim()) {
            return 5;
        }
        const wordCount = storyText.split(/\s+/).filter(Boolean).length;
        const readingTimeInSeconds = Math.ceil(wordCount / 3);
        const numberOfScenes = Math.max(1, Math.ceil(readingTimeInSeconds / 8));
        return numberOfScenes;
    }

    suggestScenesBtn.addEventListener('click', () => {
        const suggestedScenes = calculateDefaultScenes();
        sceneCountInput.value = suggestedScenes;
    });

    // --- Chức năng tạo truyện ---
    generateStoryBtn.addEventListener('click', async () => {
        const topic = topicInput.value.trim();
        const apiKey = localStorage.getItem('geminiApiKey');
        if (!apiKey) return alert('Vui lòng vào "Quản lý Khóa API" để nhập Khóa API của bạn!');
        if (!topic) return alert('Vui lòng nhập chủ đề để AI tạo truyện!');
        
        generateStoryBtn.disabled = true;
        generateStoryBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i><span>Đang viết...</span>`;
        
        const model = 'gemini-2.5-flash';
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
                sceneCountInput.value = calculateDefaultScenes();
                document.querySelector('input[name="input-mode"][value="paste"]').checked = true;
                pasteStorySection.classList.remove('hidden');
                generateStorySection.classList.add('hidden');
            }
        } catch (error)
        {
            alert(`Đã có lỗi xảy ra khi tạo truyện: ${error.message}`);
        } finally {
            generateStoryBtn.disabled = false;
            generateStoryBtn.innerHTML = `<i class="fas fa-wand-magic-sparkles"></i><span>Tạo truyện</span>`;
        }
    });
    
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

    // --- Chức năng Phân tích ---
    async function analyzeStory() {
        const story = storyInput.value.trim();
        const apiKey = localStorage.getItem('geminiApiKey');

        if (!apiKey || !story) return alert('Vui lòng nhập Khóa API Gemini và câu chuyện!');

        analyzeBtn.disabled = true;
        clearBtn.disabled = true;
        settingsBtn.disabled = true;
        exportBtn.classList.add('hidden');
        progressIndicator.classList.remove('hidden');
        progressText.innerText = 'Bước 1/2: Chuẩn bị phân tích...';
        progressBar.style.width = '10%';

        try {
            const numberOfScenes = parseInt(sceneCountInput.value, 10) || 5; 
            
            progressText.innerText = `Bước 2/2: Phân tích và tạo ${numberOfScenes} kịch bản...`;
            progressBar.style.width = '50%';
            
            const model = 'gemini-2.5-flash';
            const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            
            const mainPrompt = `
                Bạn là một Đạo diễn Hình ảnh và Kỹ sư Kịch bản AI chuyên nghiệp. Nhiệm vụ của bạn là chuyển thể một câu chuyện tiếng Việt thành một bộ dữ liệu JSON chi tiết.

                **QUY TẮC TỐI THƯỢNG:**
                1.  **NGÔN NGỮ:** TOÀN BỘ NỘI DUNG TRẢ VỀ, BAO GỒM CÁC PROMPT, PHẢI LÀ **TIẾNG VIỆT**.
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

                **QUY TRÌNH LÀM VIỆC CHI TIẾT:**

                **BƯỚC 1: PHÂN TÍCH VÀ TẠO HỒ SƠ NHÂN VẬT**
                - Đọc kỹ câu chuyện, xác định nhân vật.
                - Với mỗi nhân vật, tuân thủ nghiêm ngặt **CẤU TRÚC MÔ TẢ NHÂN VẬT ĐỒNG NHẤT** dưới đây để điền thông tin vào "ho_so_goc" và tạo ra "prompt_chan_dung".

                ---
                **CẤU TRÚC MÔ TẢ NHÂN VẬT ĐỒNG NHẤT (ÁP DỤNG CHO BƯỚC 1):**
                1.  **Thông tin cơ bản:** Loại (Người/Con vật), Giới tính, Tuổi, Nguồn gốc.
                2.  **Ngoại hình chi tiết:** Khuôn mặt, Tóc/Lông, Cơ thể, và **Điểm nhấn nhận diện** (chi tiết cố định như vết sẹo, trang sức đặc trưng, màu mắt...).
                3.  **Phong cách & trang phục:** Quần áo, phụ kiện, màu sắc chủ đạo.
                4.  **Tư thế & biểu cảm (Cho ảnh chân dung):** Tư thế, biểu cảm mặc định.
                5.  **Bối cảnh & ánh sáng (Cho ảnh chân dung):** Phông nền đơn giản, ánh sáng dịu.
                6.  **Phong cách hình ảnh:** photorealistic, ultra realistic, highly detailed.
                7.  **Nhận diện đồng nhất:** Tập trung vào việc mô tả lặp lại "Điểm nhấn nhận diện".

                **MẪU PROMPT CHÂN DUNG (DÙNG ĐỂ TẠO "prompt_chan_dung" BẰNG TIẾNG VIỆT):**
                [Định danh nhân vật: người phụ nữ châu Á 25 tuổi]
                [Ngoại hình: khuôn mặt trái xoan, tóc đen dài thẳng, da trắng, mắt nâu]
                [Đặc điểm độc nhất: vết sẹo trên má trái]
                [Trang phục hoặc phụ kiện: mặc trang phục truyền thống màu đỏ với hoa văn vàng]
                [Tư thế & Biểu cảm: đứng, mỉm cười nhẹ]
                [Bối cảnh: phông nền studio đơn giản, ánh sáng điện ảnh dịu]
                [Phong cách: siêu thực, 8K, chân dung quang học]
                ---

                **BƯỚC 2: CHUYỂN THỂ CÂU CHUYỆN THÀNH CÁC PHÂN CẢNH**
                - Chia câu chuyện thành **${numberOfScenes}** phân cảnh.
                - **LOGIC ĐỒNG BỘ NHÂN VẬT:** Khi tạo prompt cho một cảnh có nhân vật, **BẮT BUỘC** phải lấy **NGUYÊN VĂN** giá trị của "prompt_chan_dung" đã tạo cho nhân vật đó ở Bước 1 và đặt nó vào phần đầu của prompt cảnh. Sau đó, mới thêm các chi tiết về hành động và bối cảnh của riêng cảnh đó.
                - **LOGIC THOẠI CHO VIDEO (CỰC KỲ QUAN TRỌNG):** Khi tạo "prompt_video", nếu phân cảnh có lời thoại, bạn phải làm 3 việc: 
                    1. **Xác định AI đang nói**.
                    2. **Phân tích ngữ cảnh để suy ra TÔNG GIỌNG** (ví dụ: triều mến, giận dữ, thì thầm, vui vẻ).
                    3. **Kết hợp tất cả** theo định dạng bắt buộc sau: **[Tên nhân vật] nói với giọng [tông giọng] Nói bằng tiếng việt : "Nội dung câu thoại."**.

                **MẪU PROMPT PHÂN CẢNH (DÙNG CHO BƯỚC 2):**

                * **PROMPT ẢNH:**
                    "Prompt: [SAO CHÉP NGUYÊN VĂN PROMPT CHÂN DUNG VÀO ĐÂY], [Hành động/Tư thế trong cảnh], trong [Bối cảnh & môi trường của cảnh]. Biểu cảm [Biểu cảm trong cảnh].\\n---\\nPrompt loại trừ: sai khuôn mặt, thừa chi, mờ, chất lượng thấp, chữ ký, văn bản."

                * **PROMPT VIDEO:**
                    "Prompt: [SAO CHÉP NGUYÊN VĂN PROMPT CHÂN DUNG VÀO ĐÂY], [Hành động/Tư thế trong cảnh], trong [Bối cảnh & môi trường của cảnh]. [Tên nhân vật] nói với giọng [tông giọng] Nói bằng tiếng việt : "câu thoại nếu có". Chuyển động camera: [Camera]. Âm thanh: [Âm thanh/Nhạc nền].\\n---\\nPrompt loại trừ: sai khuôn mặt, thừa chi, mờ, chất lượng thấp, chuyển động giật, FPS thấp, chữ ký, văn bản."
                ---

                **Câu chuyện cần phân tích:**
                "${story}"
            `;
            
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: mainPrompt }] }],
                    generationConfig: { responseMimeType: "application/json" }
                }),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(`Lỗi API Gemini: ${errorData.error.message}`);
            }
            const data = await response.json();
            const rawJsonText = data.candidates[0].content.parts[0].text;

            progressBar.style.width = '100%';
            progressText.innerText = 'Hoàn tất!';
            
            analysisResultData = JSON.parse(rawJsonText.trim());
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
        } finally {
            setTimeout(() => {
                progressIndicator.classList.add('hidden');
                progressBar.style.width = '0%';
                clearBtn.disabled = false;
                settingsBtn.disabled = false;
                analyzeBtn.disabled = false;
            }, 1000);
        }
    }
    
    // --- Các hàm hiển thị và xuất file (Không thay đổi) ---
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