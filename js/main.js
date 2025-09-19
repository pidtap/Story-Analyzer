document.addEventListener('DOMContentLoaded', () => {
    // --- Lấy các phần tử DOM ---
    const settingsBtn = document.getElementById('settings-btn');
    const apiKeyInput = document.getElementById('api-key-input');
    const saveApiKeyBtn = document.getElementById('save-api-key-btn');
    const modal = document.getElementById('settings-modal');
    const closeBtn = document.querySelector('.close-btn');

    // Custom Alert Elements
    const customAlertModal = document.getElementById('custom-alert-modal');
    const customAlertText = document.getElementById('custom-alert-text');
    const customAlertCloseBtn = document.getElementById('custom-alert-close-btn');
    const alertContent = customAlertModal.querySelector('.alert-content');

    const storyInput = document.getElementById('story-input');
    const sceneCountInput = document.getElementById('scene-count-input');
    
    const analyzeCharactersBtn = document.getElementById('analyze-characters-btn');
    const analyzeScenesBtn = document.getElementById('analyze-scenes-btn');
    const clearBtn = document.getElementById('clear-btn');
    const exportBtn = document.getElementById('export-btn');
    
    const progressIndicator = document.getElementById('progress-indicator');
    const progressText = document.getElementById('progress-text');
    const progressBar = document.getElementById('progress-bar');
    const resultsSection = document.getElementById('results-section');
    
    const suggestScenesBtn = document.getElementById('suggest-scenes-btn');
    const generateStoryBtn = document.getElementById('generate-story-btn');
    const topicInput = document.getElementById('topic-input');
    const inputModeRadios = document.querySelectorAll('input[name="input-mode"]');
    const pasteStorySection = document.getElementById('paste-story-section');
    const generateStorySection = document.getElementById('generate-story-section');
    
    let analysisResultData = {
        danh_sach_nhan_vat: [],
        danh_sach_phan_canh: []
    };
    let isCooldownActive = false; // Biến kiểm soát thời gian chờ

    // --- Logic cho Bảng thông báo tùy chỉnh ---
    function showCustomAlert(message, type = 'info') { // type can be 'info', 'success', 'error'
        customAlertText.textContent = message;
        
        // Reset classes
        alertContent.classList.remove('info', 'success', 'error');
        // Add current type class
        alertContent.classList.add(type);

        customAlertModal.style.display = 'block';
    }
    customAlertCloseBtn.addEventListener('click', () => { customAlertModal.style.display = 'none'; });
    window.addEventListener('click', (event) => {
        if (event.target == customAlertModal) {
            customAlertModal.style.display = 'none';
        }
    });

    // --- Logic Cooldown Toàn cục ---
    function triggerGlobalCooldown(durationInSeconds) {
        if (isCooldownActive) return;
        isCooldownActive = true;

        const mainApiButtons = [analyzeCharactersBtn, analyzeScenesBtn, generateStoryBtn];
        const dynamicButtons = document.querySelectorAll('.generate-scene-prompts-btn');
        const allButtons = [...mainApiButtons, ...dynamicButtons];

        // Lưu trạng thái gốc và vô hiệu hóa các nút
        allButtons.forEach(btn => {
            // Chỉ lưu nếu chưa có trạng thái gốc (tránh ghi đè bởi trạng thái loading)
            if (!btn.dataset.originalHtml) {
                 btn.dataset.originalHtml = btn.innerHTML;
            }
            btn.disabled = true;
        });

        let timeLeft = durationInSeconds;

        const intervalId = setInterval(() => {
            // Cập nhật nội dung cho tất cả các nút
            allButtons.forEach(btn => {
                btn.innerHTML = `<i class="fas fa-hourglass-half"></i> Đợi (${timeLeft}s)`;
            });

            timeLeft--;

            if (timeLeft < 0) {
                clearInterval(intervalId);
                // Kích hoạt lại các nút và khôi phục nội dung gốc
                allButtons.forEach(btn => {
                    btn.disabled = false;
                    if (btn.dataset.originalHtml) {
                        btn.innerHTML = btn.dataset.originalHtml;
                        delete btn.dataset.originalHtml; // Dọn dẹp
                    }
                });
                isCooldownActive = false;
            }
        }, 1000);
    }

    // --- Logic cho Modal Cài đặt ---
    settingsBtn.addEventListener('click', () => {
        apiKeyInput.value = localStorage.getItem('geminiApiKey') || '';
        modal.style.display = 'block';
    });
    closeBtn.addEventListener('click', () => { modal.style.display = 'none'; });
    window.addEventListener('click', (event) => {
        if (event.target == modal) modal.style.display = 'none';
    });
    saveApiKeyBtn.addEventListener('click', () => {
        localStorage.setItem('geminiApiKey', apiKeyInput.value.trim());
        modal.style.display = 'none';
        showCustomAlert('Khóa API Gemini đã được lưu!', 'success');
    });

    // --- Logic cho Tabs ---
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(item => item.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // --- Logic cho các nút hành động chính ---
    clearBtn.addEventListener('click', () => {
        storyInput.value = '';
        analysisResultData = { danh_sach_nhan_vat: [], danh_sach_phan_canh: [] };
        tabContents.forEach(content => { content.innerHTML = ''; });
        document.getElementById('character-info').innerHTML = '';
        document.getElementById('analysis-result').innerHTML = '';
        tabs.forEach(t => t.classList.remove('active'));
        tabs[0].classList.add('active');
        tabContents.forEach(c => c.classList.remove('active'));
        tabContents[0].classList.add('active');
        exportBtn.classList.add('hidden');
        sceneCountInput.value = 5;
    });

    analyzeCharactersBtn.addEventListener('click', analyzeCharacters);
    analyzeScenesBtn.addEventListener('click', analyzeScenes);
    exportBtn.addEventListener('click', exportToExcel);

    // --- Các hàm gọi API ---
    async function callGeminiAPI(prompt, isJsonResponse = true) {
        const apiKey = localStorage.getItem('geminiApiKey');
        if (!apiKey) throw new Error('Vui lòng vào "Quản lý Khóa API" để nhập Khóa API của bạn!');
        
        const model = 'gemini-1.5-flash-latest';
        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const body = { contents: [{ parts: [{ text: prompt }] }] };
        if (isJsonResponse) {
            body.generationConfig = { responseMimeType: "application/json" };
        }

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Lỗi API Gemini: ${errorData.error.message}`);
        }
        
        const data = await response.json();
        const rawText = data.candidates[0].content.parts[0].text;
        
        if (isJsonResponse) {
            const startIndex = rawText.indexOf('{');
            const endIndex = rawText.lastIndexOf('}');
            if (startIndex === -1 || endIndex === -1) {
                console.error("Invalid JSON response from API:", rawText);
                throw new Error("Phản hồi của AI không chứa JSON hợp lệ.");
            }
            const jsonString = rawText.substring(startIndex, endIndex + 1);
            return JSON.parse(jsonString);
        }
        return rawText;
    }

    // --- QUY TRÌNH MỚI 3 BƯỚC ---
    async function analyzeCharacters() {
        const story = storyInput.value.trim();
        if (!story) return showCustomAlert('Vui lòng nhập câu chuyện!', 'error');

        triggerGlobalCooldown(15);
        setLoadingState(true, 'Bước 1/2: Trích xuất thông tin chủ thể...');
        try {
            const preliminaryPrompt = `
                **NHIỆM VỤ:** Phân tích câu chuyện và trích xuất thông tin cơ bản nhất về TẤT CẢ các chủ thể.
                **QUAN TRỌNG:** Chỉ điền những thông tin bạn thấy rõ trong văn bản. Chấp nhận để trống các trường nếu không có thông tin.
                **JSON SCHEMA:**
                \`\`\`json
                { "danh_sach_nhan_vat": [{"ten": "string", "ho_so_goc": {"dinh_danh": "string", "tuoi_tac": "string", "khuon_mat": "string", "co_the": "string", "long_da": "string", "trang_phuc": "string", "phu_kien": "string", "diem_nhan_nhan_dien": "string"}}] }
                \`\`\`
                ---
                **Câu chuyện:**
                "${story}"
            `;
            const preliminaryResult = await callGeminiAPI(preliminaryPrompt);
            const preliminaryCharacters = preliminaryResult.danh_sach_nhan_vat || [];

            if (preliminaryCharacters.length === 0) {
                showCustomAlert('Không tìm thấy chủ thể nào trong câu chuyện.', 'info');
                setLoadingState(false);
                return;
            }

            setLoadingState(true, 'Bước 2/2: Làm giàu & hoàn thiện hồ sơ...');
            const finalCharacters = [];

            for (const char of preliminaryCharacters) {
                const enrichmentPrompt = `
                    **BỐI CẢNH:** Chúng ta đang làm việc với một hồ sơ nhân vật (\`${char.ten}\`) còn thiếu thông tin.
                    
                    **NHIỆM VỤ QUAN TRỌNG NHẤT: PHÂN TÍCH GIỚI TÍNH**
                    - Dựa vào tên (\`${char.ten}\`) và bối cảnh truyện, hãy xác định giới tính của nhân vật này (Nam hay Nữ).
                    - Tất cả các chi tiết suy luận sau đó **PHẢI** phù hợp với giới tính này.

                    **QUY TRÌNH 2 BƯỚC:**

                    **BƯỚC 1: SÁNG TẠO PROMPT HOÀN CHỈNH**
                    - Dựa vào hồ sơ chưa hoàn chỉnh dưới đây và giới tính đã xác định, hãy sáng tạo ra một \`prompt_chan_dung\` (Tiếng Anh) hoàn chỉnh, chi tiết.
                    - **YÊU CẦU BẮT BUỘC VỀ PROMPT CHÂN DUNG:** Prompt phải mô tả một **bức ảnh chân dung, chụp thẳng, nhân vật nhìn trực diện vào máy ảnh (straight-on portrait shot, facing camera)**.
                    - **BẠN PHẢI TỰ SUY LUẬN** để điền vào những chỗ trống. Ví dụ, nếu "Trang phục" bị trống và nhân vật là nam, hãy nghĩ ra một bộ trang phục nam tính phù hợp.
                    - Prompt phải tuân thủ nghiêm ngặt CẤU TRÚC MASTER 7 BƯỚC.

                    **BƯỚC 2: TRÍCH XUẤT NGƯỢC ĐỂ HOÀN THIỆN HỒ SƠ**
                    - Sau khi đã tạo ra \`prompt_chan_dung\` hoàn chỉnh, hãy đọc lại nó.
                    - Dựa vào các chi tiết bạn vừa sáng tạo, hãy điền vào các trường còn trống của \`ho_so_goc_day_du\` (Tiếng Việt).
                    - **ĐẶC BIỆT:** trường \`dinh_danh\` phải có định dạng **"Tên (Giới tính)"**, ví dụ: "Khánh (Nam giới)".

                    **JSON SCHEMA ĐẦU RA BẮT BUỘC:**
                    \`\`\`json
                    {
                      "ho_so_goc_day_du": {"dinh_danh": "string", "tuoi_tac": "string", "khuon_mat": "string", "co_the": "string", "long_da": "string", "trang_phuc": "string", "phu_kien": "string", "diem_nhan_nhan_dien": "string"},
                      "mo_ta_chan_dung_viet": "string",
                      "prompt_chan_dung": "string"
                    }
                    \`\`\`
                    ---
                    **HỒ SƠ CHƯA HOÀN CHỈNH CỦA "${char.ten}":**
                    ${JSON.stringify(char.ho_so_goc, null, 2)}
                    ---
                    **TOÀN BỘ CÂU CHUYỆN (để tham khảo bối cảnh):**
                    ${story}
                    ---
                    ${getMasterPromptStructure()}
                `;

                const enrichedResult = await callGeminiAPI(enrichmentPrompt);
                finalCharacters.push({
                    ten: char.ten,
                    ho_so_goc: enrichedResult.ho_so_goc_day_du,
                    mo_ta_chan_dung_viet: enrichedResult.mo_ta_chan_dung_viet,
                    prompt_chan_dung: enrichedResult.prompt_chan_dung
                });
            }

            analysisResultData.danh_sach_nhan_vat = finalCharacters;
            
            displayCharacters();
            displayPortraitPrompts();
            showCustomAlert('Phân tích chủ thể hoàn tất!', 'success');
            exportBtn.classList.remove('hidden');

        } catch (error) {
            showCustomAlert(`Lỗi khi phân tích chủ thể: ${error.message}`, 'error');
        } finally {
            setLoadingState(false);
        }
    }
    
    async function analyzeScenes() {
        const story = storyInput.value.trim();
        if (!story) return showCustomAlert('Vui lòng nhập câu chuyện!', 'error');
        
        triggerGlobalCooldown(15);
        setLoadingState(true, 'Đang phân tích phân cảnh...');
        try {
            const numberOfScenes = parseInt(sceneCountInput.value, 10) || 5;
            const scenePrompt = `
                **NHIỆM VỤ:** Phân tích câu chuyện và trả về một đối tượng JSON CHỈ chứa một mảng \`danh_sach_phan_canh\`.
                **QUY TRÌNH BẮT BUỘC:**
                1. Đọc kỹ câu chuyện.
                2. Chia câu chuyện thành đúng **${numberOfScenes}** phân cảnh.
                3. Với mỗi phân cảnh, viết một tóm tắt ngắn (\`tom_tat_canh\`).
                **JSON SCHEMA ĐẦU RA:**
                \`\`\`json
                { "danh_sach_phan_canh": [{"tom_tat_canh": "string"}] }
                \`\`\`
                ---
                **Câu chuyện cần phân tích:**
                "${story}"
            `;
            const result = await callGeminiAPI(scenePrompt);
            analysisResultData.danh_sach_phan_canh = result.danh_sach_phan_canh || [];
            
            displaySummaries();
            showCustomAlert('Phân tích phân cảnh hoàn tất!', 'success');
            exportBtn.classList.remove('hidden');

        } catch(error) {
            showCustomAlert(`Lỗi khi phân tích phân cảnh: ${error.message}`, 'error');
        } finally {
            setLoadingState(false);
        }
    }

    resultsSection.addEventListener('click', async (event) => {
        const generateSceneBtn = event.target.closest('.generate-scene-prompts-btn');
        if (generateSceneBtn) {
            if (isCooldownActive) return; 
            if (!analysisResultData.danh_sach_nhan_vat || analysisResultData.danh_sach_nhan_vat.length === 0) {
                return showCustomAlert('Vui lòng "Phân tích Chủ thể" trước khi tạo prompt cho cảnh!', 'error');
            }
            const sceneIndex = parseInt(generateSceneBtn.dataset.sceneIndex, 10);
            await generateScenePrompts(sceneIndex, generateSceneBtn);
        }
    });

    async function generateScenePrompts(sceneIndex, button) {
        triggerGlobalCooldown(15);

        button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Đang tạo...`;

        try {
            const story = storyInput.value.trim();
            const scene = analysisResultData.danh_sach_phan_canh[sceneIndex];
            const characters = analysisResultData.danh_sach_nhan_vat;
            const prompt = `
                **NHIỆM VỤ:** Tạo prompt ảnh và video cho một phân cảnh cụ thể.
                **QUY TẮC:**
                - Phải tuân thủ 100% **CẤU TRÚC MASTER 7 BƯỚC** và **QUY TẮC VÀNG "GHIM CỨNG"**.
                - "Ghim cứng" nghĩa là phải lấy toàn bộ prompt chân dung (\`prompt_chan_dung\`) của nhân vật có trong cảnh để làm phần mở đầu cho prompt của cảnh đó.
                **JSON SCHEMA BẮT BUỘC:**
                \`\`\`json
                { "mo_ta_anh_viet": "string", "prompt_anh": "string", "mo_ta_video_viet": "string", "prompt_video": "string" }
                \`\`\`
                ---
                **TÓM TẮT CẢNH CẦN TẠO PROMPT:**
                "${scene.tom_tat_canh}"
                ---
                **DỮ LIỆU CHỦ THỂ (để "GHIM CỨNG"):**
                ${JSON.stringify(characters, null, 2)}
                ---
                **TOÀN BỘ CÂU CHUYỆN (để lấy bối cảnh):**
                ${story}
                ---
                ${getMasterPromptStructure()}
            `;
            
            const result = await callGeminiAPI(prompt);
            analysisResultData.danh_sach_phan_canh[sceneIndex] = { ...scene, ...result };
            displayImagePrompts();
            displayVideoPrompts();
            showCustomAlert('Tạo prompt cho cảnh hoàn tất!', 'success');

        } catch (error) {
            showCustomAlert(`Lỗi tạo prompt cảnh: ${error.message}`, 'error');
        } finally {
             // Việc khôi phục nút sẽ do hàm cooldown xử lý
        }
    }

    function displayCharacters() {
        const div = document.getElementById('character-info');
        div.innerHTML = '';
        const characters = analysisResultData?.danh_sach_nhan_vat || [];
        if (characters.length === 0) {
            div.innerHTML = '<p>Chưa có thông tin chủ thể. Hãy bấm nút "Phân tích Chủ thể".</p>'; return;
        }
        characters.forEach((char) => {
            const profile = char.ho_so_goc || {};
            div.innerHTML += `
                <div class="character-card scene">
                    <div class="scene-header">
                         <h3>👤 ${char.ten || 'Không tên'}</h3>
                    </div>
                    <ul class="details-list">
                        <li><strong>Định danh:</strong> ${profile.dinh_danh || ''}</li>
                        <li><strong>Tuổi tác:</strong> ${profile.tuoi_tac || ''}</li>
                        <li><strong>Khuôn mặt:</strong> ${profile.khuon_mat || ''}</li>
                        <li><strong>Cơ thể:</strong> ${profile.co_the || ''}</li>
                        <li><strong>Lông & Da:</strong> ${profile.long_da || ''}</li>
                        <li><strong>Trang phục:</strong> ${profile.trang_phuc || ''}</li>
                        <li><strong>Phụ kiện:</strong> ${profile.phu_kien || ''}</li>
                        <li><strong>Điểm nhấn nhận diện:</strong> ${profile.diem_nhan_nhan_dien || ''}</li>
                    </ul>
                </div>`;
        });
    }

    function displayPortraitPrompts() {
        const div = document.getElementById('portrait-prompt');
        div.innerHTML = '';
        const characters = analysisResultData?.danh_sach_nhan_vat || [];
        if (characters.length === 0 || !characters.some(c => c.prompt_chan_dung)) {
            div.innerHTML = '<p>Chưa có prompt chân dung. Hãy bấm nút "Phân tích Chủ thể".</p>'; return;
        }
        characters.forEach(char => {
            div.innerHTML += `
                <div class="prompt-card scene">
                    <div class="scene-header">
                        <h3>🖼️ Prompt Chủ thể: ${char.ten || 'Không tên'}</h3>
                        <button class="copy-btn" title="Copy prompt"><i class="far fa-copy"></i></button>
                    </div>
                    <h4 class="prompt-label">Diễn giải (Tiếng Việt)</h4>
                    <p class="prompt-description-vi">${char.mo_ta_chan_dung_viet || 'N/A'}</p>
                    <h4 class="prompt-label">Prompt (Tiếng Anh)</h4>
                    <pre class="prompt-text">${char.prompt_chan_dung || 'N/A'}</pre>
                </div>`;
        });
    }
    
    function displaySummaries() {
        const div = document.getElementById('analysis-result');
        div.innerHTML = '';
        const scenes = analysisResultData?.danh_sach_phan_canh || [];
        if (scenes.length === 0) {
            div.innerHTML = '<p>Chưa có tóm tắt. Hãy bấm nút "Phân tích Phân cảnh".</p>'; return;
        }
        scenes.forEach((scene, index) => {
            div.innerHTML += `
                <div class="summary-card scene">
                    <div class="scene-header">
                        <h3>🎬 Tóm tắt: Cảnh ${index + 1}</h3>
                        <button class="generate-scene-prompts-btn" data-scene-index="${index}">
                            <i class="fas fa-wand-magic-sparkles"></i> Tạo Prompt
                        </button>
                    </div>
                    <p>${scene.tom_tat_canh || 'Không có dữ liệu'}</p>
                </div>`;
        });
    }
    
    function displayImagePrompts() {
        const div = document.getElementById('image-prompt');
        div.innerHTML = '';
        const scenesWithPrompts = (analysisResultData?.danh_sach_phan_canh || []).filter(s => s.prompt_anh);
        if (scenesWithPrompts.length === 0) {
            div.innerHTML = '<p>Chưa có prompt ảnh. Hãy bấm nút "Tạo Prompt" ở tab tóm tắt.</p>'; return;
        }
        scenesWithPrompts.forEach((scene) => {
             const originalIndex = analysisResultData.danh_sach_phan_canh.findIndex(s => s.tom_tat_canh === scene.tom_tat_canh);
             if (originalIndex !== -1) {
                div.innerHTML += `
                    <div class="prompt-card scene">
                        <div class="scene-header">
                            <h3>🎨 Kịch bản Ảnh: Cảnh ${originalIndex + 1}</h3>
                            <button class="copy-btn" title="Copy kịch bản ảnh"><i class="far fa-copy"></i></button>
                        </div>
                        <h4 class="prompt-label">Diễn giải (Tiếng Việt)</h4>
                        <p class="prompt-description-vi">${scene.mo_ta_anh_viet || ''}</p>
                        <h4 class="prompt-label">Prompt (Tiếng Anh)</h4>
                        <pre class="prompt-text">${scene.prompt_anh || ''}</pre>
                    </div>`;
             }
        });
    }

    function displayVideoPrompts() {
        const div = document.getElementById('video-prompt');
        div.innerHTML = '';
        const scenesWithPrompts = (analysisResultData?.danh_sach_phan_canh || []).filter(s => s.prompt_video);
        if (scenesWithPrompts.length === 0) {
            div.innerHTML = '<p>Chưa có prompt video. Hãy bấm nút "Tạo Prompt" ở tab tóm tắt.</p>'; return;
        }
        scenesWithPrompts.forEach((scene) => {
            const originalIndex = analysisResultData.danh_sach_phan_canh.findIndex(s => s.tom_tat_canh === scene.tom_tat_canh);
            if(originalIndex !== -1) {
                div.innerHTML += `
                    <div class="prompt-card scene">
                        <div class="scene-header">
                            <h3>🎥 Kịch bản Video: Cảnh ${originalIndex + 1}</h3>
                            <button class="copy-btn" title="Copy kịch bản video"><i class="far fa-copy"></i></button>
                        </div>
                        <h4 class="prompt-label">Diễn giải (Tiếng Việt)</h4>
                        <p class="prompt-description-vi">${scene.mo_ta_video_viet || ''}</p>
                        <h4 class="prompt-label">Prompt (Tiếng Anh)</h4>
                        <pre class="prompt-text">${scene.prompt_video || ''}</pre>
                    </div>`;
            }
        });
    }

    function setLoadingState(isLoading, message = 'Đang xử lý...') {
        analyzeCharactersBtn.disabled = isLoading;
        analyzeScenesBtn.disabled = isLoading;
        clearBtn.disabled = isLoading;

        if(isLoading) {
            progressIndicator.classList.remove('hidden');
            progressText.innerText = message;
            progressBar.style.width = '25%';
        } else {
            progressBar.style.width = '100%';
            progressText.innerText = 'Hoàn tất!';
            setTimeout(() => progressIndicator.classList.add('hidden'), 500);
        }
    }
    
    function getMasterPromptStructure() {
        return `
            ### CẤU TRÚC PROMPT TẠO ẢNH & VIDEO (MASTER TEMPLATE 7 BƯỚC)
            **1. Định danh chủ thể (Subject Identification)**
            * Loại: human, animal, creature, plant, object...
            * Đặc tính: male/female, age (young, old), size (giant, tiny), role (hunter, warrior, primitive).
            * *Riêng Người tiền sử:* prehistoric hominid, early human ancestor, caveman, Paleolithic human. scientific anthropological reconstruction, documentary realism.
            ---
            **!! CÂU LỆNH GÁN CỨNG (BẮT BUỘC):**
            "If a face reference image is provided, use the exact face from the reference with 99.99% identical facial features, hairstyle and hair color unchanged; if no reference is given, use the text description below."
            ---
            **2. Ngoại hình / Hình dáng chi tiết (Appearance & Form)**
            * **Khuôn mặt (Face):**
                * *Người tiền sử:* heavy brow ridge, sloping forehead, prognathic jaw, massive square jawline, broad flat nose, wide cheekbones, deep eye sockets, small intense eyes, uneven large teeth, thick coarse lips, asymmetrical primitive face, angular rugged bone structure, stern/intimidating/grim/menacing expression.
            * **Cơ thể (Body):**
                * *Người tiền sử:* apelike proportions: long arms reaching mid-thigh, shorter bowed legs. barrel-shaped chest, rounded shoulders, stooped hunched posture, broad flat feet, long curved fingers.
            * **Lông & Da (Hair & Skin):**
                * *Người tiền sử:* entire body covered with thick coarse body hair, matted and dirty. skin is sunburnt, rough, scarred, gritty, with imperfections. not plastic, not wax, not smooth.
            * **Trang phục (Clothing):**
                * *Người tiền sử:* crude animal hide loincloth, fur scraps, vines belt.
            * **Phụ kiện (Accessories):**
                * *Người tiền sử:* stone axe, crude spear, bone necklace, wolf pelt.
            * **Đặc điểm nhận diện (Unique Identifiers):**
                * *Người tiền sử:* scar across cheek, missing tooth, tangled hair.
            **3. Trạng thái / Hành động (State & Action)**
            * Hành động: hunting, making fire, walking with hunched posture, carrying stone tool, roaring, grimacing.
            **4. Bối cảnh (Background & Environment)**
            * Địa điểm: rocky cave entrance, dense prehistoric forest, misty valley.
            * Chi tiết: scattered bones, primitive stone tools, campfire smoke.
            **5. Phong cách & Ánh sáng (Style & Lighting)**
            * Phong cách: ultra-realistic, cinematic, scientific anthropological reconstruction, documentary realism.
            * Ánh sáng: raw natural lighting, gritty textures, harsh midday sun, golden hour, torchlight.
            * Chất lượng: photorealistic 4K/8K, sharp focus, hyper-detailed.
            **6. Chuyển động (Video Only)**
            * Chủ thể: walking, chopping, dragging prey.
            * Môi trường: wind in forest, campfire flickering, dust clouds.
            * Camera: tracking, wide shot, pan.
            **7. Negative Prompt (Loại trừ lỗi)**
            * cartoon, anime, fantasy barbarian, modern human, gym body, symmetrical handsome face, upright modern posture, trimmed beard, modern hairstyle, plastic-like texture, wax statue, glossy render, blurry, low quality, distorted anatomy, oversaturated, watermark, text overlay, cropped.
            ---
            **QUY TẮC VÀNG "GHIM CỨNG" (CỰC KỲ QUAN TRỌNG):**
            - Khi tạo prompt cho một cảnh (\`prompt_anh\`, \`prompt_video\`) có chứa một hoặc nhiều chủ thể, BẠN BẮT BUỘC PHẢI tạo một "khối nhân vật" hoàn chỉnh cho MỖI chủ thể đó.
            - "Khối nhân vật" này phải được BÊ NGUYÊN VĂN từ \`prompt_chan_dung\` của chủ thể, bao gồm **Mục 1 (Định danh)**, **câu lệnh gán cứng "If a face reference..."**, và toàn bộ **Mục 2 (Ngoại hình)**.
            - Prompt của cảnh phải BẮT ĐẦU bằng (các) "khối nhân vật" này, sau đó mới thêm các phần **3. Hành động**, **4. Bối cảnh**, **5. Phong cách**, **6. Chuyển động (cho video)** và **7. Negative Prompt** của riêng cảnh đó.
            ---
            **PROMPT THAM KHẢO (Về văn phong và cách kết hợp):**
            "Ultra-realistic scientific anthropological reconstruction of a prehistoric hominid, straight-on portrait shot, facing camera.
            If a face reference image is provided, use the exact face from the reference with 99.99% identical facial features, hairstyle and hair color unchanged; if no reference is given, use the text description below.
            He has a primitive apelike face: heavy brow ridge, sloping forehead, deep-set eyes, broad flat nose, prognathic jaw, wide cheekbones, thick uneven lips, and large irregular teeth. Skin rough, scarred, gritty, asymmetrical — not plastic, not modern. Entire body covered with coarse matted brown hair, muscular but crude, with long arms, bowed legs, barrel chest, and hunched posture. He wears a crude animal hide loincloth tied with vines.
            (This is a portrait, so sections 3 and 4 are minimal or absent)
            Style: ultra-realistic, cinematic documentary photography, photorealistic 8K, anthropological reconstruction, raw natural textures.
            Negative Prompt: cartoon, anime, fantasy barbarian, plastic-like texture, wax statue, glossy render, modern human proportions, gym body, handsome symmetrical face, trimmed beard, modern hairstyle, blurry, low quality, oversaturated, watermark, cropped."`;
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
        if (!analysisResultData || (!analysisResultData.danh_sach_nhan_vat.length && !analysisResultData.danh_sach_phan_canh.length)) {
            return showCustomAlert('Không có dữ liệu để xuất!', 'error');
        }
        const workbook = XLSX.utils.book_new();
        const characters = analysisResultData.danh_sach_nhan_vat || [];
        const scenes = analysisResultData.danh_sach_phan_canh || [];
        const charData = characters.map(c => ({
            'Tên': c.ten,
            'Định danh': c.ho_so_goc?.dinh_danh, 'Tuổi tác': c.ho_so_goc?.tuoi_tac, 'Khuôn mặt': c.ho_so_goc?.khuon_mat, 'Cơ thể': c.ho_so_goc?.co_the, 'Lông & Da': c.ho_so_goc?.long_da, 'Trang phục': c.ho_so_goc?.trang_phuc, 'Phụ kiện': c.ho_so_goc?.phu_kien, 'Điểm nhấn': c.ho_so_goc?.diem_nhan_nhan_dien,
            'Diễn giải Prompt': c.mo_ta_chan_dung_viet, 'Prompt Chân dung': c.prompt_chan_dung
        }));
        if(charData.length > 0) {
            const wsChars = XLSX.utils.json_to_sheet(charData);
            XLSX.utils.book_append_sheet(workbook, wsChars, 'Hồ sơ Chủ thể');
        }
        const sceneData = scenes.map((s, i) => ({
            'Cảnh': `Cảnh ${i + 1}`, 'Tóm tắt': s.tom_tat_canh,
            'Diễn giải Ảnh': s.mo_ta_anh_viet, 'Prompt Ảnh': s.prompt_anh,
            'Diễn giải Video': s.mo_ta_video_viet, 'Prompt Video': s.prompt_video,
        }));
        if(sceneData.length > 0) {
            const wsScenes = XLSX.utils.json_to_sheet(sceneData);
            XLSX.utils.book_append_sheet(workbook, wsScenes, 'Kịch bản Phân cảnh');
        }
        XLSX.writeFile(workbook, 'TaleAnalysis_KichBanChiTiet.xlsx');
    }

    // Các hàm và event listener phụ
    suggestScenesBtn.addEventListener('click', () => {
        const storyText = storyInput.value;
        if (!storyText.trim()) { sceneCountInput.value = 5; return; }
        const wordCount = storyText.split(/\s+/).filter(Boolean).length;
        const readingTimeInSeconds = Math.ceil(wordCount / 3); 
        const suggestedScenes = Math.max(1, Math.ceil(readingTimeInSeconds / 8));
        sceneCountInput.value = suggestedScenes;
    });

    generateStoryBtn.addEventListener('click', async () => {
        if (isCooldownActive) return;
        const topic = topicInput.value.trim();
        if (!topic) return showCustomAlert('Vui lòng nhập chủ đề để AI tạo truyện!', 'error');
        
        triggerGlobalCooldown(15);
        generateStoryBtn.disabled = true;
        generateStoryBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i><span>Đang viết...</span>`;
        try {
            const prompt = `Viết một câu chuyện ngắn bằng tiếng Việt (khoảng 300-500 từ) dựa trên chủ đề: "${topic}".`;
            const generatedStory = await callGeminiAPI(prompt, false);

            if (generatedStory) {
                storyInput.value = generatedStory;
                document.querySelector('input[name="input-mode"][value="paste"]').checked = true;
                pasteStorySection.classList.remove('hidden');
                generateStorySection.classList.add('hidden');
                suggestScenesBtn.click();
            }
        } catch (error) {
            showCustomAlert(`Đã có lỗi xảy ra khi tạo truyện: ${error.message}`, 'error');
        } finally {
            // Việc khôi phục nút sẽ do hàm cooldown xử lý
        }
    });



    inputModeRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            pasteStorySection.classList.toggle('hidden', radio.value !== 'paste');
            generateStorySection.classList.toggle('hidden', radio.value !== 'generate');
        });
    });
});