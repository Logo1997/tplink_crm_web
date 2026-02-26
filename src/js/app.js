const App = {
    currentPage: 'login',
    sessionCookie: '',
    currentUser: null,
    currentProduct: null,
    products: [],
    
    init() {
        this.loadSavedCredentials();
        this.bindEvents();
    },
    
    bindEvents() {
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });
        
        document.getElementById('search-btn').addEventListener('click', () => {
            this.searchProducts();
        });
        
        document.getElementById('search-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.searchProducts();
            }
        });
        
        document.getElementById('hide-discontinued').addEventListener('change', () => {
            this.renderProductList();
        });
        
        document.getElementById('inventory-btn').addEventListener('click', () => {
            this.queryInventory();
        });
    },
    
    loadSavedCredentials() {
        const savedUsername = localStorage.getItem('tplink_username');
        const savedRemember = localStorage.getItem('tplink_remember');
        
        if (savedRemember === 'true' && savedUsername) {
            document.getElementById('username').value = savedUsername;
            document.getElementById('remember').checked = true;
        }
    },
    
    async login() {
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const remember = document.getElementById('remember').checked;
        
        if (!username || !password) {
            this.showError('请输入用户名和密码');
            return;
        }
        
        this.setLoading(true);
        this.hideError();
        
        try {
            const response = await fetch('https://sales.tp-link.net/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: new URLSearchParams({
                    username: username,
                    password: password
                }),
                credentials: 'include'
            });
            
            const data = await response.json();
            
            if (data.success === false) {
                throw new Error(data.msg || '登录失败');
            }
            
            const setCookie = response.headers.get('set-cookie');
            if (setCookie) {
                this.sessionCookie = setCookie;
            }
            
            this.currentUser = {
                username: data.userName || username,
                officeName: data.officeName || ''
            };
            
            if (remember) {
                localStorage.setItem('tplink_username', username);
                localStorage.setItem('tplink_remember', 'true');
            } else {
                localStorage.removeItem('tplink_username');
                localStorage.removeItem('tplink_remember');
            }
            
            document.getElementById('user-info').textContent = 
                `${this.currentUser.username} (${this.currentUser.officeName})`;
            
            this.showPage('main');
            this.showToast('登录成功');
            
        } catch (error) {
            this.showError(error.message);
        } finally {
            this.setLoading(false);
        }
    },
    
    logout() {
        this.sessionCookie = '';
        this.currentUser = null;
        this.products = [];
        this.currentProduct = null;
        document.getElementById('password').value = '';
        this.showPage('login');
    },
    
    async searchProducts() {
        const model = document.getElementById('search-input').value.trim();
        
        if (!model) {
            this.showToast('请输入产品型号');
            return;
        }
        
        this.setLoading(true);
        document.getElementById('status-text').textContent = '搜索中...';
        
        try {
            const response = await fetch(
                `https://sales.tp-link.net/api/line/findByPage?blurValue=${encodeURIComponent(model)}&undefined=on&start=0&limit=50`,
                { credentials: 'include' }
            );
            
            const data = await response.json();
            this.products = (data.rows || []).map(p => ({
                ...p,
                isExactMatch: p.productModel && p.productModel.toUpperCase() === model.toUpperCase()
            }));
            
            this.renderProductList();
            
        } catch (error) {
            this.showToast('搜索失败: ' + error.message);
            document.getElementById('status-text').textContent = '搜索失败';
        } finally {
            this.setLoading(false);
        }
    },
    
    renderProductList() {
        const hideDiscontinued = document.getElementById('hide-discontinued').checked;
        const filteredProducts = hideDiscontinued 
            ? this.products.filter(p => p.lifeCycleMeaning !== '停产')
            : this.products;
        
        const container = document.getElementById('product-list');
        
        if (filteredProducts.length === 0) {
            container.innerHTML = '<div class="empty-state">未找到匹配产品</div>';
            document.getElementById('status-text').textContent = '未找到匹配产品';
            return;
        }
        
        const total = this.products.length;
        const filtered = filteredProducts.length;
        let statusText = `找到 ${filtered} 个产品`;
        if (filtered < total) {
            statusText += `（过滤${total - filtered}个停产）`;
        }
        document.getElementById('status-text').textContent = statusText;
        
        container.innerHTML = filteredProducts.map(p => `
            <div class="product-item ${p.isExactMatch ? 'exact-match' : ''}" onclick="App.showProductDetail('${p.productModel}')">
                <div class="product-header">
                    <span class="product-model">${p.productModel || ''}</span>
                    <span style="color: ${p.lifeCycleMeaning === '停产' ? '#999' : '#11998e'}; font-size: 12px;">
                        ${p.lifeCycleMeaning || ''}
                    </span>
                </div>
                <div class="product-name">${this.truncate(p.productName, 30)}</div>
            </div>
        `).join('');
    },
    
    showProductDetail(model) {
        const product = this.products.find(p => p.productModel === model);
        if (!product) return;
        
        this.currentProduct = product;
        
        const content = document.getElementById('detail-content');
        content.innerHTML = `
            <div class="section-title">基本信息</div>
            <div class="info-row">
                <span class="info-label">产品型号</span>
                <span class="info-value">${product.productModel || ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.productModel || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">产品名称</span>
                <span class="info-value">${this.truncate(product.productName, 20)}</span>
                <button class="btn-copy" onclick="App.copyText('${(product.productName || '').replace(/'/g, "\\'")}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">品牌</span>
                <span class="info-value">${product.brandValue || ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.brandValue || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">系列</span>
                <span class="info-value">${product.seriesValue || ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.seriesValue || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">生命周期</span>
                <span class="info-value">${product.lifeCycleMeaning || ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.lifeCycleMeaning || ''}')">复制</button>
            </div>
            
            <div class="section-title">价格信息</div>
            <div class="info-row">
                <span class="info-label">价格</span>
                <span class="info-value">${product.price ? '¥' + this.formatNumber(product.price) : ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.price || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">业务折扣</span>
                <span class="info-value">${product.businessDiscount || ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.businessDiscount || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">高折扣价</span>
                <span class="info-value">${product.highDiscountPrice ? '¥' + this.formatNumber(product.highDiscountPrice) : ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.highDiscountPrice || ''}')">复制</button>
            </div>
            <div class="info-row">
                <span class="info-label">低折扣价</span>
                <span class="info-value">${product.lowDiscountPrice ? '¥' + this.formatNumber(product.lowDiscountPrice) : ''}</span>
                <button class="btn-copy" onclick="App.copyText('${product.lowDiscountPrice || ''}')">复制</button>
            </div>
        `;
        
        this.showPage('detail');
    },
    
    async queryInventory() {
        if (!this.currentProduct) return;
        
        const btn = document.getElementById('inventory-btn');
        btn.textContent = '查询中...';
        btn.disabled = true;
        
        try {
            const response = await fetch(
                `https://sales.tp-link.net/api/inv/findInvQtyTab?productModel=${encodeURIComponent(this.currentProduct.productModel)}&showPrice=true&start=0`,
                { credentials: 'include' }
            );
            
            const data = await response.json();
            const inventoryList = data.rows || [];
            
            this.renderInventory(inventoryList);
            this.showPage('inventory');
            
        } catch (error) {
            this.showToast('库存查询失败: ' + error.message);
        } finally {
            btn.textContent = '查询库存';
            btn.disabled = false;
        }
    },
    
    renderInventory(list) {
        document.getElementById('inventory-title').textContent = 
            `${this.currentProduct.productModel} 库存`;
        
        const container = document.getElementById('inventory-content');
        
        if (list.length === 0) {
            container.innerHTML = '<div class="empty-state">暂无库存记录</div>';
            return;
        }
        
        let totalQty = 0;
        list.forEach(item => totalQty += item.quantity || 0);
        
        let html = `
            <div class="inventory-item inventory-header">
                <div class="inventory-value">仓库</div>
                <div class="inventory-value">库存</div>
                <div class="inventory-value">在途</div>
                <div class="inventory-value">价格</div>
            </div>
        `;
        
        list.forEach(item => {
            html += `
                <div class="inventory-item">
                    <div class="inventory-value">${this.truncate(item.subInventory || '', 10)}</div>
                    <div class="inventory-value ${item.quantity > 0 ? 'positive' : ''}">${item.quantity || 0}</div>
                    <div class="inventory-value">${item.inTransitQty || 0}</div>
                    <div class="inventory-value">${this.truncate(item.priceInfo || '', 8)}</div>
                </div>
            `;
        });
        
        html += `
            <div style="margin-top: 15px; padding: 10px; background: #f0f7ff; border-radius: 8px; text-align: center;">
                <span style="color: #1a90ff; font-weight: 600;">总库存: ${totalQty}</span>
                <span style="color: #999; margin-left: 15px;">共 ${list.length} 条记录</span>
            </div>
        `;
        
        container.innerHTML = html;
    },
    
    showPage(page) {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById(`${page}-page`).classList.add('active');
        this.currentPage = page;
    },
    
    setLoading(show) {
        document.getElementById('loading-overlay').style.display = show ? 'flex' : 'none';
    },
    
    showError(msg) {
        const el = document.getElementById('login-error');
        el.textContent = msg;
        el.style.display = 'block';
    },
    
    hideError() {
        document.getElementById('login-error').style.display = 'none';
    },
    
    showToast(msg) {
        const toast = document.getElementById('toast');
        toast.textContent = msg;
        toast.style.display = 'block';
        
        setTimeout(() => {
            toast.style.display = 'none';
        }, 2000);
    },
    
    copyText(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                this.showToast('已复制');
            });
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            this.showToast('已复制');
        }
    },
    
    truncate(str, len) {
        if (!str) return '';
        return str.length > len ? str.substring(0, len) + '...' : str;
    },
    
    formatNumber(num) {
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
