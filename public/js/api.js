const API = {
    baseUrl: 'https://sales.tp-link.net',
    
    async login(username, password) {
        const response = await fetch(`${this.baseUrl}/api/login`, {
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
        
        if (!response.ok) {
            throw new Error('登录失败');
        }
        
        const data = await response.json();
        if (data.success === false) {
            throw new Error(data.msg || '登录失败');
        }
        
        return data;
    },
    
    async searchProducts(model, cookie) {
        const url = `${this.baseUrl}/api/line/findByPage?blurValue=${encodeURIComponent(model)}&undefined=on&start=0&limit=50`;
        
        const response = await fetch(url, {
            headers: {
                'Cookie': cookie
            },
            credentials: 'include'
        });
        
        if (!response.ok) {
            throw new Error('搜索失败');
        }
        
        const data = await response.json();
        return data.rows || [];
    },
    
    async queryInventory(model, cookie) {
        const url = `${this.baseUrl}/api/inv/findInvQtyTab?productModel=${encodeURIComponent(model)}&showPrice=true&start=0`;
        
        const response = await fetch(url, {
            headers: {
                'Cookie': cookie
            },
            credentials: 'include'
        });
        
        if (!response.ok) {
            throw new Error('库存查询失败');
        }
        
        const data = await response.json();
        return data.rows || [];
    }
};
