//时区计算
(function(){
	var $zone = document.getElementById('zone');
	var $time1 = document.getElementById('time1');
	var $time2 = document.getElementById('time2');
	var $date1 = document.getElementById('date1');
	var $date2 = document.getElementById('date2');
	var $left = document.getElementById('left');
	var $top = document.getElementById('top');
	var $place = document.getElementById('place');
	var map = [
		[149,-1],//格林威治
		[319,-1],//国际日期变更线
		[319,116],//萨摩亚
		[10,84],//夏威夷
		[12,32],//阿拉斯加
		[41,64],//美国太平洋沿岸
		[56,64],//美国山地
		[56,42],//加拿大中部
		[61,82],//墨西哥
		[72,62],//美国中部-芝加哥
		[82,99],//南美洲太平洋-波哥大
		[81,66],//美国东部-纽约
		[82,58],//加拿大东部-渥太华
		[82,82],//南美洲西部-圣地亚哥
		[88,57],//大西洋
		[94,49],//加拿大纽芬兰-圣约翰斯
		[106,116],//东南美洲-巴西利亚
		[99,96],//南美洲东部-乔治城
		[110,78],//大西洋中部
		[119,63],//亚速岛
		[149,50],//英国
		[137,91],//利比里亚
		[162,61],//罗马
		[163,53],//中欧-布拉格
		[162,50],//西欧-柏林
		[180,72],//以色列
		[170,54],//东欧
		[174,74],//开罗
		[170,65],//雅典
		[170,130],//南非
		[189,70],//巴格达
		[180,45],//莫斯科
		[195,69],//伊朗
		[196,80],//阿布扎比
		[209,69],//阿富汗
		[216,69],//巴基斯坦
		[215,86],//印度
		[215,61],//中亚
		[234,84],//缅甸-仰光
		[239,89],//曼谷
		[251,62],//中国大陆-北京
		[256,80],//台湾-台北
		[252,130],//澳大利亚西部-珀斯
		[273,68],//东京
		[269,114],//澳大利亚西部
		[282,135],//澳大利亚东部
		[277,90],//关岛
		[319,81],//太平洋中部
		[306,140],//新西兰
		[307,118]//斐济
	];
	var position={
		left:-1,
		top:-1,
		set:function(left,top){
			var _seft = this;
			var time = 20;
			var left_steps = (left - _seft.left)/time,
					top_steps = (top - _seft.top)/time;
			var i = 0;
			var hander = setInterval(function(){
				i++;
				if(i<time){
					_seft.left += left_steps;
					_seft.top += top_steps;
					$left.style.left = _seft.left+'px';
					$top.style.top = _seft.top+'px';
				}else{
					$left.style.left = left+'px';
					$top.style.top = top+'px';
					hander&&clearInterval(hander);
				}
			},25);
		}
	}
	var setPosition = function(left,top){
		var _left=-1,_top=-1;
		var time = 20;
		var left_steps = (left - _left)/time,
				top_steps = (top - _top)/time;
		var i = 0;
		var hander = setInterval(function(){
			i++;
			if(i<time){
				_left += left_steps;
				_top += top_steps;
				$left.style.left = _left+'px';
				$top.style.top = _top+'px';
			}else{
				$left.style.left = left+'px';
				$top.style.top = top+'px';
				hander&&clearInterval(hander);
			}
		},25);
	};
	//添加cookie
	var setCookie = function(objName,objValue,objHours,objDomain,objPath){
	    var str = objName + "=" + escape(objValue);
	    if(objHours > 0){ //为时不设定过期时间，浏览器关闭时cookie自动消失
	        var date = new Date();
	        var ms = objHours*3600*1000;
	        date.setTime(date.getTime() + ms);
	        str += "; expires=" + date.toGMTString();
	        if(objDomain){
	            str += ";domain="+objDomain;
	        }
	        if(objPath){
	            str += ";path="+objPath;
	        }
	    }
	    document.cookie = str;
	};
	//获取指定名称的cookie的值
	var getCookie = function(objName){
		var arrStr = document.cookie.split("; ");
		for(var i = 0;i < arrStr.length;i ++){
			var temp = arrStr[i].split("=");
			if(temp[0] == objName) return unescape(temp[1]);
		}
	};
	//获取日期数据
	var getTime = function(date){
		return {
			'year':date.getFullYear(),
			'month':date.getMonth()+1,
			'day':date.getDate(),
			'hour':date.getHours(),
			'minute':date.getMinutes(),
			'second':date.getSeconds(),
			'offset':date.getTimezoneOffset()
		};
	};
	//时间格式化
	var timeFormat = function(time){
		return (time['hour']>9?time['hour']:'0'+time['hour'])+':'+(time['minute']>9?time['minute']:'0'+time['minute'])+':'+(time['second']>9?time['second']:'0'+time['second']);
	};
	var dateFormat = function(time){
		return time['year']+'-'+(time['month']>9?time['month']:'0'+time['month'])+'-'+(time['day']>9?time['day']:'0'+time['day']);
	};
	//时间换算
	var countTime = function(){
		var date = new Date();
		var time = getTime(date);
		$time1.innerHTML = timeFormat(time);
		$date1.innerHTML = dateFormat(time);
		var hour = +_value.slice(0,3);
		var minute = +_value.slice(3,5);
		date.setMinutes(time['minute']+time['offset']+hour*60+minute);
		//美国日光节约时间法案
		var lightSavingBegin,lightSavingEnd,isLigthSaving=false;
		lightSavingBegin = new Date(time['year'],3,0);
		lightSavingBegin.setDate(lightSavingBegin.getDate()+(7-lightSavingBegin.getDay())%7+7);
		lightSavingEnd = new Date(time['year'],10,0);
		lightSavingEnd.setDate(lightSavingEnd.getDate()+(7-lightSavingEnd.getDay())%7);
		if(_value.indexOf('*')>0&&date>=lightSavingBegin&&date<=lightSavingEnd){
			isLigthSaving=true;
			date.setHours(time['hour']+1);
		}
		time = getTime(date);
		$time2.innerHTML = timeFormat(time);
		$date2.innerHTML = dateFormat(time)+(isLigthSaving?'(R)':'');
	}
	$zone.onchange = function(){
		_value = $zone.value;
		var index = $zone.selectedIndex;
		position.set(map[index][0],map[index][1]);
		$place.innerHTML = _value.substr(6);
		setCookie("TZ",$zone.selectedIndex,24);
	}
	$zone.selectedIndex=getCookie("TZ")||0;
	var _value = $zone.value;
	setInterval(countTime,1000);
	countTime();
	position.set(map[$zone.selectedIndex][0],map[$zone.selectedIndex][1]);
	$place.innerHTML = _value.substr(6);
})();

// 查询工具（已本地化：公历<->农历改用离线 lunar.js 换算，无需联网）
(function(){
    var prefixInteger = function (num, n) {
        return (Array(n).join(0) + num).slice(-n);
    };

    // 本地结果浮层
    function showResult(title, rows){
        var mask = document.getElementById('__localResultMask');
        if(!mask){
            mask = document.createElement('div');
            mask.id = '__localResultMask';
            mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99999;';
            mask.onclick = function(e){ if(e.target===mask) mask.style.display='none'; };
            var box = document.createElement('div');
            box.style.cssText = 'background:#fff;border-radius:10px;padding:24px 30px 24px;min-width:320px;max-width:90%;box-shadow:0 8px 40px rgba(0,0,0,.25);font-family:Arial,"Microsoft Yahei";color:#1f2328;position:relative;';
            var close = document.createElement('button');
            close.textContent = '×';
            close.style.cssText = 'position:absolute;top:8px;right:12px;border:0;background:none;font-size:22px;cursor:pointer;color:#888;';
            close.onclick = function(){ mask.style.display='none'; };
            box.appendChild(close);
            var h = document.createElement('h3');
            h.style.cssText = 'margin:0 0 16px;font-size:18px;color:#2095f2;';
            box.appendChild(h);
            var body = document.createElement('div');
            body.id = '__localResultBody';
            body.style.cssText = 'font-size:15px;line-height:2;';
            box.appendChild(body);
            mask.appendChild(box);
            document.body.appendChild(mask);
        }
        mask.querySelector('h3').textContent = title;
        var body = document.getElementById('__localResultBody');
        body.innerHTML = '';
        rows.forEach(function(r){
            var line = document.createElement('div');
            line.innerHTML = '<b style="color:#888;display:inline-block;min-width:72px;">'+r[0]+'</b><span>'+r[1]+'</span>';
            body.appendChild(line);
        });
        mask.style.display = 'flex';
    }
    function detailRows(r){
        return [
            ['公历', r.solar.text + ' ' + r.week],
            ['农历', r.lunar.text],
            ['干支', r.ganzhi.year+'年 '+r.ganzhi.month+'月 '+r.ganzhi.day+'日'],
            ['生肖', r.lunar.animal],
            ['节气', r.term || '无'],
            ['节日', r.festival || '无']
        ];
    }

    // 公历转农历 —— 本地换算
    document.solarForm.onsubmit = function(){
        try{
            var r = Lunar.solarToLunar(+this.year.value, +this.month.value, +this.day.value);
            showResult('公历转农历 · 本地换算', detailRows(r));
        }catch(e){ showResult('提示', [['错误', e.message]]); }
        return false;
    };

    // 农历转公历 —— 本地换算
    document.lunarForm.onsubmit = function(){
        try{
            var r = Lunar.lunarToSolar(+this.year.value, +this.month.value, +this.day.value, this.isLeap.checked);
            showResult('农历转公历 · 本地换算', detailRows(r));
        }catch(e){ showResult('提示', [['错误', e.message]]); }
        return false;
    };

    // 八字/生日分析依赖外部命理服务，保留联网跳转
    document.timeForm.onsubmit = function(){
        var year=this.year.value,month=this.month.value,day=this.day.value,hour=this.hour.value,type=this.type.value;
        window.open('https://www.zhouyisuanming.net/'+type+'/'+year+'-'+prefixInteger(month,2)+'-'+prefixInteger(day,2)+'-'+prefixInteger(hour,2)+'.html');
        return false;
    };
    document.dateForm.onsubmit = function(){
        var month=this.month.value,day=this.day.value,type=this.type.value;
        window.open('https://www.zhouyisuanming.net/'+type+'/'+prefixInteger(month,2)+'-'+prefixInteger(day,2)+'.html');
        return false;
    };
})();